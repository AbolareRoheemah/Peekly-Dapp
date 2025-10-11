'use client';

import { useEffect, useState } from 'react';
import { useViemClients } from '@/hooks/useViemClient';
import { useWallets } from '@privy-io/react-auth';
import { toast } from 'sonner';

const MOONBASE_ALPHA_CHAIN_ID = 1287;

export default function NetworkChecker() {
  const { switchToMoonbaseAlpha, isWalletAvailable } = useViemClients();
  const { wallets } = useWallets();
  const [currentChainId, setCurrentChainId] = useState<number | null>(null);
  const [isSwitching, setIsSwitching] = useState(false);

  const activeWallet = wallets[0];
  const isCorrectNetwork = currentChainId === MOONBASE_ALPHA_CHAIN_ID;

  // Check current network & listen for network changes
  useEffect(() => {
    let cleanup: (() => void) | undefined;

    const checkNetwork = async () => {
      if (!activeWallet) return;

      try {
        const provider = await activeWallet.getEthereumProvider();
        if (!provider) return;

        // Get current chain ID
        const chainId = await provider.request({ method: 'eth_chainId' });
        const chainIdNumber = parseInt(chainId as string, 16);
        setCurrentChainId(chainIdNumber);

        // Listen for network changes
        if (provider.on && provider.removeListener) {
          // Correct handler signature: (chainId: string | number) => void
          const handleChainChanged = (chainId: string | number) => {
            const chainIdStr = typeof chainId === 'string' ? chainId : String(chainId);
            const chainIdNumber = parseInt(chainIdStr, 16);
            setCurrentChainId(chainIdNumber);
            console.log('Network changed to:', chainIdNumber);
          };
          provider.on('chainChanged', handleChainChanged);

          cleanup = () => {
            provider.removeListener('chainChanged', handleChainChanged);
          };
        }
      } catch (error) {
        console.error('Failed to check network or setup listener:', error);
      }
    };

    checkNetwork();

    return () => {
      if (cleanup) cleanup();
    };
  }, [activeWallet]);

  const handleSwitchNetwork = async () => {
    setIsSwitching(true);
    try {
      await switchToMoonbaseAlpha();
      toast.success('Switched to Moonbase Alpha!');
    } catch (error) {
      console.error('Failed to switch network:', error);
      toast.error('Failed to switch network. Please switch manually in your wallet.');
    } finally {
      setIsSwitching(false);
    }
  };

  if (!isWalletAvailable) return null;

  if (isCorrectNetwork) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          <div>
            <p className="font-medium text-green-800">Connected to Moonbase Alpha</p>
            <p className="text-sm text-green-600">Chain ID: {currentChainId}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
          <div>
            <p className="font-medium text-red-800">Wrong Network</p>
            <p className="text-sm text-red-600">
              {currentChainId 
                ? `Currently on Chain ID: ${currentChainId}` 
                : 'Unknown network'}
            </p>
            <p className="text-sm text-red-600">
              Please switch to Moonbase Alpha (Chain ID: 1287)
            </p>
          </div>
        </div>
        <button
          onClick={handleSwitchNetwork}
          disabled={isSwitching}
          className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 disabled:bg-gray-400 transition-colors"
        >
          {isSwitching ? 'Switching...' : 'Switch Network'}
        </button>
      </div>
    </div>
  );
}