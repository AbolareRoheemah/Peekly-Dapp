import { moonbaseAlpha } from 'viem/chains';

// Export Moonbase Alpha chain directly from viem/chains
// This includes all the correct configuration automatically
export { moonbaseAlpha };

// RPC URL for Moonbase Alpha
export const MOONBASE_RPC_URL = 'https://rpc.api.moonbase.moonbeam.network';

// For reference, moonbaseAlpha includes:
// {
//   id: 1287,
//   name: 'Moonbase Alpha',
//   network: 'moonbase-alpha',
//   nativeCurrency: {
//     decimals: 18,
//     name: 'DEV',
//     symbol: 'DEV',
//   },
//   rpcUrls: {
//     default: {
//       http: ['https://rpc.api.moonbase.moonbeam.network'],
//     },
//   },
//   blockExplorers: {
//     default: {
//       name: 'Moonscan',
//       url: 'https://moonbase.moonscan.io',
//     },
//   },
// }