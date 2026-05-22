//backend/controllers/costController.js 
const axios = require('axios'); 
const ORS_API_KEY = process.env.ORS_API_KEY;

const BASE_RATE_PER_KM = 50;
const BASE_RATE_PER_KG = 10;

exports.estimateCost = async (req, res) => {
  const { origin, destination, inventory } = req.body;

  try {
    if (!origin || !destination || !inventory?.length) {
      return res.status(400).json({ error: 'Missing origin, destination, or inventory' });
    }

    // Step 1: Geocode origin & destination using ORS
    const geocode = async (place) => {
      const response = await axios.get('https://api.openrouteservice.org/geocode/search', {
        params: {
          api_key: ORS_API_KEY,
          text: place,
          size: 1,
          boundary_country: 'KEN'  // 🌍 restrict to Kenya
        }
      });

      const coords = response.data.features?.[0]?.geometry?.coordinates;
      if (!coords) throw new Error(`Unable to geocode: ${place}`);
      return coords; // [lng, lat]
    };

    const originCoords = await geocode(origin);           // [lng, lat]
    const destinationCoords = await geocode(destination); // [lng, lat]
    
    console.log('🟡 Origin Coordinates (lng, lat):', originCoords);
    console.log('🟡 Destination Coordinates (lng, lat):', destinationCoords);

    // Step 2: Get driving distance using ORS Directions API
    const directionsRes = await axios.post(
      'https://api.openrouteservice.org/v2/directions/driving-car',
      {
        coordinates: [originCoords, destinationCoords]
      },
      {
        headers: {
          Authorization: ORS_API_KEY,
          'Content-Type': 'application/json'
        }
      }
    );

    const distanceInMeters = directionsRes.data.routes?.[0]?.summary?.distance;
    if (!distanceInMeters) {
      throw new Error('ORS Directions API failed to return distance');
    }

    const distanceInKm = distanceInMeters / 1000;

    // Step 3: Calculate total weight
    const totalWeight = inventory.reduce(
      (sum, item) => sum + (item.quantity * item.weight_kg),
      0
    );

    // Step 4: Pricing logic
    const distanceCost = distanceInKm * BASE_RATE_PER_KM;
    const weightCost = totalWeight * BASE_RATE_PER_KG;
    const totalCost = distanceCost + weightCost;

    // Step 5: Send response with reversed coordinates [lat, lng]
    res.json({
      distance_km: distanceInKm.toFixed(2),
      total_weight_kg: totalWeight,
      distance_cost: distanceCost.toFixed(2),
      weight_cost: weightCost.toFixed(2),
      estimated_cost: totalCost.toFixed(2),
      origin_coords: [originCoords[1], originCoords[0]],         // [lat, lng]
      destination_coords: [destinationCoords[1], destinationCoords[0]] // [lat, lng]
    });
  } catch (err) {
    console.error('ORS Estimation Error:', err.message);
    res.status(500).json({ error: err.message || 'Cost estimation failed' });
  }
};
