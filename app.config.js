const appJson = require('./app.json');

// MapLibre is an open-source native renderer and requires no provider API key.
// OpenFreeMap supplies the public vector style; Photon and OSRM supply search
// and road-routing data through their documented public endpoints.
module.exports = ({ config }) => ({ ...(config || appJson.expo), ...appJson.expo });
