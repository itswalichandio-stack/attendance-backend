# ============================================================
# End-to-end API test for the Attendance backend.
# Server must be running on http://localhost:4000.
# Run:  powershell -ExecutionPolicy Bypass -File .\test-api.ps1
# ============================================================

$ErrorActionPreference = "Stop"
$base = "http://localhost:4000"
$script:pass = $true

function Check($name, $cond, $detail) {
  $s = if ($cond) { "PASS" } else { "FAIL" }
  if (-not $cond) { $script:pass = $false }
  Write-Host ("[{0}] {1} -> {2}" -f $s, $name, $detail)
}

# 1. Health check
$health = Invoke-RestMethod "$base/health"
Check "health check" ($health.status -eq "ok") $health.status

# 2. Employee login
$login = Invoke-RestMethod "$base/api/auth/login" -Method Post -ContentType "application/json" `
  -Body (@{ email = "user@demo.com"; password = "user123" } | ConvertTo-Json)
$h = @{ Authorization = "Bearer $($login.token)" }
Check "employee login" ($login.token -and $login.user.role -eq "user") ("user=" + $login.user.name)

# 3. Status before check-in
$st = Invoke-RestMethod "$base/api/attendance/status" -Headers $h
Check "status before check-in" ($st.checked_in -eq $false) ("checked_in=" + $st.checked_in)

# 4. Check-in inside geofence
$r1 = Invoke-RestMethod "$base/api/attendance/location" -Method Post -Headers $h -ContentType "application/json" `
  -Body (@{ latitude = 31.520369; longitude = 74.358728 } | ConvertTo-Json)
Check "check-in inside geofence" ($r1.event -eq "check-in" -and $r1.inside) `
  ("event=" + $r1.event + " dist=" + $r1.distance_meters + "m")

# 5. Idempotency: same location -> no duplicate
$r2 = Invoke-RestMethod "$base/api/attendance/location" -Method Post -Headers $h -ContentType "application/json" `
  -Body (@{ latitude = 31.520369; longitude = 74.358728 } | ConvertTo-Json)
Check "idempotency (no duplicate)" ($r2.event -eq "none" -and $r2.inside) ("event=" + $r2.event)

Start-Sleep -Seconds 2

# 6. Check-out from far location
$r3 = Invoke-RestMethod "$base/api/attendance/location" -Method Post -Headers $h -ContentType "application/json" `
  -Body (@{ latitude = 31.6; longitude = 74.5 } | ConvertTo-Json)
Check "check-out from far location" `
  ($r3.event -eq "check-out" -and -not $r3.inside -and $r3.session.duration_seconds -ge 0) `
  ("event=" + $r3.event + " dur=" + $r3.session.duration_seconds + "s dist=" + $r3.distance_meters + "m")

# 7. Admin login
$admin = Invoke-RestMethod "$base/api/auth/login" -Method Post -ContentType "application/json" `
  -Body (@{ email = "admin@demo.com"; password = "admin123" } | ConvertTo-Json)
$ah = @{ Authorization = "Bearer $($admin.token)" }
Check "admin login" ($admin.user.role -eq "admin") ("role=" + $admin.user.role)

# 8. Daily report (today)
$today = (Get-Date).ToString("yyyy-MM-dd")
$daily = Invoke-RestMethod "$base/api/reports/daily?date=$today" -Headers $ah
Check "daily report" ($daily.report.Count -ge 1) `
  ("rows=" + $daily.report.Count + " hours=" + $daily.report[0].total_hours)

# 9. Location report
$loc = Invoke-RestMethod "$base/api/reports/location" -Headers $ah
Check "location report" ($loc.report.Count -ge 1) `
  ("geofences=" + $loc.report.Count + " first=" + $loc.report[0].geofence_name + " sessions=" + $loc.report[0].total_sessions)

# 10. Users list
$users = Invoke-RestMethod "$base/api/users" -Headers $ah
Check "users list" ($users.users.Count -ge 2) ("users=" + $users.users.Count)

# 11. RBAC guard: employee hitting admin-only route must 403
try {
  Invoke-RestMethod "$base/api/users" -Headers $h | Out-Null
  Check "RBAC 403 guard" $false "no error thrown (expected 403)"
} catch {
  $code = $_.Exception.Response.StatusCode.value__
  Check "RBAC 403 guard" ($code -eq 403) ("status=" + $code)
}

Write-Host ""
if ($script:pass) {
  Write-Host "===== RESULT: ALL TESTS PASSED =====" -ForegroundColor Green
  exit 0
} else {
  Write-Host "===== RESULT: SOME TESTS FAILED =====" -ForegroundColor Red
  exit 1
}
