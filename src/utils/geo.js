// Geospatial helpers for geofencing.

const EARTH_RADIUS_M = 6371000; // mean Earth radius in meters

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Haversine distance between two lat/lng points, in meters.
 * Accurate enough for geofencing at human scales.
 */
function distanceMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

/**
 * Returns true if (lat,lng) is within `radius` meters of the
 * geofence center.
 */
function isInsideGeofence(lat, lng, geofence) {
  const d = distanceMeters(
    Number(lat),
    Number(lng),
    Number(geofence.latitude),
    Number(geofence.longitude)
  );
  return { inside: d <= Number(geofence.radius), distance: d };
}

module.exports = { distanceMeters, isInsideGeofence };
