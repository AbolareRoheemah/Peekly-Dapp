// import '@rainbow-me/rainbowkit/styles.css';

// import { getDefaultConfig } from '@rainbow-me/rainbowkit';
// import {
//   liskSepolia
// } from 'wagmi/chains';
// import { http } from 'wagmi';

// export const config = getDefaultConfig({
//   appName: 'My RainbowKit App',
//   projectId: 'YOUR_PROJECT_ID',
//   chains: [liskSepolia],
//   ssr: true, // If your dApp uses server side rendering (SSR)
//   transports: {
//     [liskSepolia.id]: http('https://rpc.sepolia-api.lisk.com/'),
//   },
// });

// import { http } from 'wagmi'
// import { createConfig } from '@privy-io/wagmi';
// import { liskSepolia } from 'viem/chains'

// export const config = createConfig({
//   chains: [liskSepolia],
//   transports: {
//     [liskSepolia.id]: http('https://rpc.sepolia-api.lisk.com/'),
//   },
//   ssr: true, // Enable server-side rendering support
// })

// Polkadot integration

import { http, createConfig } from 'wagmi';

// Configure the Polkadot Hub chain
const assetHub = {
  id: 420420422,
  name: 'polkadot-hub-testnet',
  network: 'polkadot-hub-testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'PAS',
    symbol: 'PAS',
  },
  rpcUrls: {
    default: {
      http: ['https://testnet-passet-hub-eth-rpc.polkadot.io'],
    },
  },
  blockExplorers: {
    default: {
      name: 'Polkadot Asset Hub Explorer',
      url: 'https://blockscout-passet-hub.parity-testnet.parity.io/',
    },
  },
  testnet: true,
} as const;

// Create wagmi config
export const config = createConfig({
  chains: [assetHub],
  transports: {
    [assetHub.id]: http("https://testnet-passet-hub-eth-rpc.polkadot.io"),
  },
});