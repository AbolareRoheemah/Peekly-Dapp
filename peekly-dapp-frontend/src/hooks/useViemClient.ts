import { useMemo } from 'react';
import { createPublicClient, createWalletClient, custom, http, WalletClient } from 'viem';
import { moonbaseAlpha, MOONBASE_RPC_URL } from '@/lib/chainConfig';
import { usePrivy, useWallets } from '@privy-io/react-auth';

/**
 * Hook to create and manage Viem clients for blockchain interactions with Privy
 * Now configured for Moonbase Alpha
 * 
 * Returns:
 * - publicClient: For reading data from the blockchain
 * - getWalletClient: Function to get wallet client for signing transactions
 * - isWalletAvailable: Boolean indicating if wallet is connected
 * - address: Current connected wallet address
 * - isAuthenticated: Whether Privy session is authenticated
 * - isReady: Whether Privy is ready
 */
export function useViemClients() {
  const { ready, authenticated } = usePrivy();
  const { wallets } = useWallets();

  // Create public client (for reading)
  const publicClient = useMemo(() => {
    return createPublicClient({
      chain: moonbaseAlpha,
      transport: http(MOONBASE_RPC_URL),
    });
  }, []);

  // Get the active wallet from Privy
  const activeWallet = wallets[0]; // Use the first connected wallet
  const address = activeWallet?.address as `0x${string}` | undefined;

  // Check if wallet is available
  const isWalletAvailable = ready && authenticated && !!activeWallet;

  // Function to get wallet client (for writing) using Privy's wallet
  const getWalletClient = async (): Promise<WalletClient> => {
    if (!ready) {
      throw new Error('Privy is not ready. Please wait a moment.');
    }

    if (!authenticated) {
      throw new Error('Please log in with Privy first.');
    }

    if (!activeWallet) {
      throw new Error('No wallet connected. Please connect a wallet through Privy.');
    }

    try {
      // Get the Ethereum provider from Privy's wallet
      const provider = await activeWallet.getEthereumProvider();

      if (!provider) {
        throw new Error('Failed to get Ethereum provider from Privy wallet.');
      }

      // Get the wallet address
      const walletAddress = activeWallet.address as `0x${string}`;

      if (!walletAddress) {
        throw new Error('No wallet address found.');
      }

      // Create wallet client using Privy's provider with explicit account
      const walletClient = createWalletClient({
        account: walletAddress,
        chain: moonbaseAlpha,
        transport: custom(provider),
      });

      // Double check the account is set
      if (!walletClient.account) {
        console.error('Wallet client created but account is missing');
        throw new Error('Failed to create wallet client with account.');
      }

      console.log('Wallet client created successfully with account:', walletClient.account.address);

      return walletClient;
    } catch (error) {
      console.error('Failed to get wallet client:', error);
      throw error;
    }
  };

  // Helper function to switch to Moonbase Alpha network using Privy
  const switchToMoonbaseAlpha = async (): Promise<void> => {
    if (!activeWallet) {
      throw new Error('No wallet connected');
    }

    try {
      const provider = await activeWallet.getEthereumProvider();
      
      if (!provider) {
        throw new Error('Failed to get provider');
      }

      const chainId = `0x${moonbaseAlpha.id.toString(16)}`; // 0x507 for Moonbase Alpha

      try {
        // Try to switch to the network
        await provider.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId }],
        });
      } catch (switchError: any) {
        // This error code indicates that the chain has not been added
        if (switchError.code === 4902) {
          await provider.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId,
                chainName: moonbaseAlpha.name,
                nativeCurrency: moonbaseAlpha.nativeCurrency,
                rpcUrls: moonbaseAlpha.rpcUrls.default.http,
                blockExplorerUrls: [moonbaseAlpha.blockExplorers?.default.url],
              },
            ],
          });
        } else {
          throw new Error('Failed to switch to Moonbase Alpha network');
        }
      }
    } catch (error) {
      console.error('Failed to switch network:', error);
      throw error;
    }
  };

  return {
    publicClient,
    getWalletClient,
    address,
    switchToMoonbaseAlpha,
    isWalletAvailable,
    isAuthenticated: authenticated,
    isReady: ready,
  };
}

/**
 * Hook to get current connected wallet address from Privy
 */
export function useWalletAddress() {
  const { wallets } = useWallets();
  const activeWallet = wallets[0];
  
  return { 
    address: activeWallet?.address as `0x${string}` | undefined,
    isConnected: !!activeWallet,
  };
}