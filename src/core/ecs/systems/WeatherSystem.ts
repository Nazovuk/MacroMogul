import { GameWorld, WeatherType } from '../world'

const TICKS_PER_DAY = 30 // 1 real second = 1 game day

export const weatherSystem = (world: GameWorld) => {
  // Only process weather changes once per day
  if (world.tick % TICKS_PER_DAY !== 0) return world

  const weather = world.weather

  // Decrease duration
  if (weather.remainingTicks > 0) {
    weather.remainingTicks -= TICKS_PER_DAY
  } 
  
  // If time is up, pick a new weather
  if (weather.remainingTicks <= 0) {
    // Basic transition probabilities
    const roll = Math.random()

    if (weather.type === WeatherType.Clear) {
      if (roll < 0.1) {
        weather.type = WeatherType.Rain
        weather.severity = 1
        weather.remainingTicks = TICKS_PER_DAY * (3 + Math.floor(Math.random() * 4)) // 3-6 days
      } else if (roll < 0.15) {
        weather.type = WeatherType.Heatwave
        weather.severity = 2
        weather.remainingTicks = TICKS_PER_DAY * (5 + Math.floor(Math.random() * 5)) // 5-9 days
      } else if (roll < 0.2 && world.month >= 11 || world.month <= 2) {
        // Winter
        weather.type = WeatherType.Snow
        weather.severity = 1
        weather.remainingTicks = TICKS_PER_DAY * (3 + Math.floor(Math.random() * 5)) // 3-7 days
      }
    } else if (weather.type === WeatherType.Rain) {
      if (roll < 0.2) {
        weather.type = WeatherType.Storm
        weather.severity = 3
        weather.remainingTicks = TICKS_PER_DAY * (1 + Math.floor(Math.random() * 3)) // 1-3 days
      } else if (roll < 0.6) {
        weather.type = WeatherType.Clear
        weather.severity = 1
        weather.remainingTicks = TICKS_PER_DAY * (7 + Math.floor(Math.random() * 10)) // 7-16 days
      }
    } else {
      // Storm, Snow, Heatwave tend to end and become clear
      if (roll < 0.7) {
        weather.type = WeatherType.Clear
        weather.severity = 1
        weather.remainingTicks = TICKS_PER_DAY * (5 + Math.floor(Math.random() * 10))
      }
    }

    // Dispatch notification for extreme weather
    if (weather.severity >= 2 && typeof window !== 'undefined') {
      const weatherName = WeatherType[weather.type];
      window.dispatchEvent(new CustomEvent('game-notification', {
        detail: {
          message: `Extreme Weather Alert: ${weatherName} is affecting logistics and retail demand!`,
          type: weather.severity >= 3 ? 'danger' : 'warning',
          timestamp: Date.now()
        }
      }));
    }
  }

  // Handle seasonal changes based on month if needed, but the probabilistic model above loosely covers it.
  return world
}

export function getWeatherLogisticsMultiplier(weatherType: WeatherType): number {
  switch (weatherType) {
    case WeatherType.Clear: return 1.0;
    case WeatherType.Rain: return 0.8;
    case WeatherType.Storm: return 0.5;
    case WeatherType.Snow: return 0.7;
    case WeatherType.Heatwave: return 0.9;
    default: return 1.0;
  }
}

export function getWeatherRetailMultiplier(weatherType: WeatherType): number {
  switch (weatherType) {
    case WeatherType.Clear: return 1.0;
    case WeatherType.Rain: return 0.9; // People stay home
    case WeatherType.Storm: return 0.6; // No one shops
    case WeatherType.Snow: return 0.8; 
    case WeatherType.Heatwave: return 1.2; // People go to AC malls/buy drinks
    default: return 1.0;
  }
}
