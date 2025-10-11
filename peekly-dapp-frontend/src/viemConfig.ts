// Viem configuration for Moonbase Alpha
import { moonbaseAlpha } from 'viem/chains';

// Export Moonbase Alpha chain
export const chain = moonbaseAlpha;

// RPC URL
export const RPC_URL = 'https://rpc.api.moonbase.moonbeam.network';

// Chain configuration (for reference)
export const chainConfig = {
  id: 1287,
  name: 'Moonbase Alpha',
  network: 'moonbase-alpha',
  nativeCurrency: {
    decimals: 18,
    name: 'DEV',
    symbol: 'DEV',
  },
  rpcUrls: {
    default: {
      http: ['https://rpc.api.moonbase.moonbeam.network'],
    },
  },
  blockExplorers: {
    default: {
      name: 'Moonscan',
      url: 'https://moonbase.moonscan.io',
    },
  },
  testnet: true,
} as const;

// Export for backwards compatibility if needed
export { moonbaseAlpha };
export default moonbaseAlpha;