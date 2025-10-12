"use client";

import React from "react";
import { PrivyProvider } from "@privy-io/react-auth";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { createConfig, http } from "wagmi";
import { moonbaseAlpha } from "viem/chains";

const queryClient = new QueryClient();

// Create wagmi config
const config = createConfig({
  chains: [moonbaseAlpha],
  transports: {
    [moonbaseAlpha.id]: http(),
  },
});

interface ProvidersProps {
  children: React.ReactNode;
}

export default function Providers({ children }: ProvidersProps) {
  return (
    <PrivyProvider
      appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID || ""}
      clientId={process.env.NEXT_PUBLIC_CLIENT_ID}
      config={{
        // Configure supported chains for Privy
        supportedChains: [
          {
            id: 1287, // Moonbase Alpha
            name: 'Moonbase Alpha',
            network: 'moonbase-alpha',
            nativeCurrency: {
              name: 'DEV',
              symbol: 'DEV',
              decimals: 18,
            },
            rpcUrls: {
              default: {
                http: ['https://rpc.api.moonbase.moonbeam.network'],
              },
            },
          },
        ],
        // Default chain
        defaultChain: {
          id: 1287,
          name: 'Moonbase Alpha',
          network: 'moonbase-alpha',
          nativeCurrency: {
            name: 'DEV',
            symbol: 'DEV',
            decimals: 18,
          },
          rpcUrls: {
            default: {
              http: ['https://rpc.api.moonbase.moonbeam.network'],
            },
          },
        },
        // Create embedded wallets for users who don't have a wallet
        embeddedWallets: {
          createOnLogin: "users-without-wallets",
        },
        // Add appearance config
        appearance: {
          theme: "dark",
          accentColor: "#8b5cf6",
        },
        // Configure login methods - remove email, add Farcaster
        loginMethods: ["farcaster", "wallet"],
        // Configure Farcaster
        farcaster: {
          enabled: true,
        },
        // Disable email login
        email: {
          enabled: false,
        }
      }}
    >
      <WagmiProvider config={config}>
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      </WagmiProvider>
    </PrivyProvider>
  );
}