-- ============================================================
-- Attendance System - MySQL Schema
-- Database: attendance_db
-- ============================================================

CREATE DATABASE IF NOT EXISTS attendance_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE attendance_db;

-- ------------------------------------------------------------
-- geofences
-- A geofence is a circular area defined by a center point and
-- a radius (in meters). Users are assigned to a geofence.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS geofences (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(150) NOT NULL,
  latitude    DECIMAL(10, 7) NOT NULL,   -- e.g. 31.5203690
  longitude   DECIMAL(10, 7) NOT NULL,   -- e.g. 74.3587280
  radius      INT UNSIGNED NOT NULL DEFAULT 150,  -- meters
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_geofence_name (name)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- users
-- Each user can be assigned to one geofence (their work site).
-- role: 'admin' can manage geofences/users and view all reports;
--       'user' is a regular mobile-app employee.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(150) NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('admin', 'user') NOT NULL DEFAULT 'user',
  geofence_id   INT UNSIGNED NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  CONSTRAINT fk_users_geofence
    FOREIGN KEY (geofence_id) REFERENCES geofences (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- attendance_logs
-- One row per check-in/check-out session.
-- check_out_time is NULL while a session is "open" (user is
-- currently inside the geofence). duration_seconds is computed
-- on check-out. work_date stores the calendar day of check-in
-- for fast daily/monthly reporting.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance_logs (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id          INT UNSIGNED NOT NULL,
  geofence_id      INT UNSIGNED NULL,
  work_date        DATE NOT NULL,
  check_in_time    DATETIME NOT NULL,
  check_out_time   DATETIME NULL,
  duration_seconds INT UNSIGNED NULL,
  -- last known coordinates at check-in (useful for auditing)
  check_in_lat     DECIMAL(10, 7) NULL,
  check_in_lng     DECIMAL(10, 7) NULL,
  status           ENUM('open', 'closed') NOT NULL DEFAULT 'open',
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_attendance_user_date (user_id, work_date),
  INDEX idx_attendance_geofence (geofence_id),
  INDEX idx_attendance_status (user_id, status),
  CONSTRAINT fk_attendance_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_attendance_geofence
    FOREIGN KEY (geofence_id) REFERENCES geofences (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB;
