import { StormfallPhotonNetwork } from './photon-game-network.js';

// Expose the bundled SDK-backed class to the legacy inline game bootstrap.
if (typeof window.__resolveStormfallPhoton === 'function') {
  window.__resolveStormfallPhoton({ StormfallPhotonNetwork });
}
