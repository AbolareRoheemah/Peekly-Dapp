import { useState, useCallback, useEffect } from 'react';
import { useViemClients } from '@/hooks/useViemClient';
import { 
  readHasPaid, 
  writePayETH,
} from '@/hooks/contractInteractions';
import { toast } from 'sonner';
import { ABI } from '@/app/abi';
import { usePrivy } from '@privy-io/react-auth';

// ============================================
// READ HOOK: hasPaid
// ============================================

export function useHasPaidViem(account: string | undefined, contentID: string) {
  const { publicClient } = useViemClients();
  const [data, setData] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchHasPaid = useCallback(async () => {
    if (!account || !contentID) {
      setData(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await readHasPaid(publicClient, account, contentID);
      setData(result);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch payment status');
      setError(error);
      console.error('useHasPaidViem error:', error);
    } finally {
      setIsLoading(false);
    }
  }, [publicClient, account, contentID]);

  useEffect(() => {
    fetchHasPaid();
  }, [fetchHasPaid]);

  return {
    data,
    isLoading,
    error,
    refetch: fetchHasPaid,
  };
}

// ============================================
// WRITE HOOK: payETH
// ============================================

export function usePayETHViem() {
  const { publicClient, getWalletClient, switchToMoonbaseAlpha } = useViemClients();
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [txHash, setTxHash] = useState<`0x${string}` | null>(null);

  const payETH = useCallback(
    async (creator: string, contentID: string, value: bigint) => {
      setIsLoading(true);
      setIsSuccess(false);
      setError(null);
      setTxHash(null);

      try {
        // Step 1: Get wallet client (connects to user's wallet)
        const walletClient = await getWalletClient();

        // Step 2: Check current network and switch if needed
        const currentChainId = await walletClient.getChainId();
        const expectedChainId = 1287; // Moonbase Alpha

        if (currentChainId !== expectedChainId) {
          console.log(`Wrong network. Switching to Moonbase Alpha...`);
          toast.info('Please switch to Moonbase Alpha network in your wallet');
          
          try {
            await switchToMoonbaseAlpha();
            toast.success('Network switched successfully!');
            // Wait a moment for the network to switch
            await new Promise(resolve => setTimeout(resolve, 1000));
          } catch (switchError) {
            throw new Error('Please manually switch to Moonbase Alpha (Chain ID: 1287) in your wallet');
          }
        }

        console.log('Initiating ETH payment...', {
          creator,
          contentID,
          value: value.toString(),
        });

        // Step 3: Execute the payment transaction
        const result = await writePayETH(
          publicClient,
          walletClient,
          creator,
          contentID,
          value
        );

        setTxHash(result.hash);
        setIsSuccess(result.success);

        if (result.success) {
          toast.success('Payment successful!');
        } else {
          toast.error('Transaction failed');
        }

        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Payment failed');
        setError(error);
        console.error('usePayETHViem error:', error);
        toast.error(error.message);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [publicClient, getWalletClient, switchToMoonbaseAlpha]
  );

  // Reset success state after some time
  useEffect(() => {
    if (isSuccess) {
      const timer = setTimeout(() => setIsSuccess(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [isSuccess]);

  return {
    payETH,
    isLoading,
    isSuccess,
    error,
    txHash,
  };
}

// ============================================
// ERC20 TOKEN HOOKS
// ============================================

// ERC20 ABI fragment for approve/allowance
const ERC20_ABI = [
  {
    constant: true,
    inputs: [
      { name: "_owner", type: "address" },
      { name: "_spender", type: "address" }
    ],
    name: "allowance",
    outputs: [{ name: "remaining", type: "uint256" }],
    type: "function",
    stateMutability: "view"
  },
  {
    constant: false,
    inputs: [
      { name: "_spender", type: "address" },
      { name: "_value", type: "uint256" }
    ],
    name: "approve",
    outputs: [{ name: "success", type: "bool" }],
    type: "function",
    stateMutability: "nonpayable"
  }
] as const;

const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}`;

/**
 * Check ERC20 token allowance
 */
export function useTokenAllowance(
  tokenAddress: string | null | undefined, 
  owner: string | undefined, 
  spender: string | undefined
) {
  const { publicClient } = useViemClients();
  const [data, setData] = useState<bigint | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchAllowance = useCallback(async () => {
    if (!tokenAddress || !owner || !spender) {
      setData(null);
      return;
    }

    setIsPending(true);
    setError(null);

    try {
      const result = await publicClient.readContract({
        address: tokenAddress as `0x${string}`,
        abi: ERC20_ABI,
        functionName: 'allowance',
        args: [owner as `0x${string}`, spender as `0x${string}`],
      });
      setData(result as bigint);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch allowance');
      setError(error);
    } finally {
      setIsPending(false);
    }
  }, [publicClient, tokenAddress, owner, spender]);

  useEffect(() => {
    fetchAllowance();
  }, [fetchAllowance]);

  return { data, isPending, error, refetch: fetchAllowance };
}

/**
 * Approve ERC20 token spending
 */
export function useApproveToken() {
  const { publicClient, getWalletClient, address } = useViemClients();
  const { authenticated } = usePrivy();
  const [isApproveLoading, setIsApproveLoading] = useState(false);
  const [isApproveSuccess, setIsApproveSuccess] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [hash, setHash] = useState<`0x${string}` | null>(null);

  const approve = useCallback(
    async (tokenAddress: string, amount: bigint) => {
      setIsApproveLoading(true);
      setIsApproveSuccess(false);
      setError(null);
      setHash(null);

      if (!address) {
        const err = new Error('Wallet not connected');
        setError(err);
        toast.error('Wallet not connected');
        setIsApproveLoading(false);
        throw err;
      }

      if (!authenticated) {
        const err = new Error('User not authenticated');
        setError(err);
        toast.error('User not authenticated');
        setIsApproveLoading(false);
        throw err;
      }

      try {
        const walletClient = await getWalletClient();

        // Simulate
        const { request } = await publicClient.simulateContract({
          address: tokenAddress as `0x${string}`,
          abi: ERC20_ABI,
          functionName: 'approve',
          args: [CONTRACT_ADDRESS, amount],
          account: address,
        });

        console.log('Approve simulation successful, executing...');

        // Execute
        const txHash = await walletClient.writeContract(request);
        setHash(txHash);

        console.log('Approve transaction submitted:', txHash);

        // Wait for confirmation
        const receipt = await publicClient.waitForTransactionReceipt({ 
          hash: txHash,
          confirmations: 1
        });

        setIsApproveSuccess(receipt.status === 'success');
        
        if (receipt.status === 'success') {
          toast.success('Token approval successful!');
        } else {
          toast.error('Approval transaction failed');
        }

        return {
          hash: txHash,
          receipt,
          success: receipt.status === 'success',
        };
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Approval failed');
        setError(error);
        console.error('Approve error:', error);
        toast.error(error.message);
        throw error;
      } finally {
        setIsApproveLoading(false);
      }
    },
    [publicClient, getWalletClient, address, authenticated]
  );

  // Reset success state after some time
  useEffect(() => {
    if (isApproveSuccess) {
      const timer = setTimeout(() => setIsApproveSuccess(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [isApproveSuccess]);

  return {
    approve,
    isApproveLoading,
    isApproveSuccess,
    error,
    hash,
  };
}

/**
 * Pay with ERC20 tokens for content
 */
export function usePayToken() {
  const { publicClient, getWalletClient, address, switchToMoonbaseAlpha } = useViemClients();
  const { authenticated } = usePrivy();
  const [isPayTokenLoading, setIsPayTokenLoading] = useState(false);
  const [isPayTokenSuccess, setIsPayTokenSuccess] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [hash, setHash] = useState<`0x${string}` | null>(null);

  const payToken = useCallback(
    async (creator: string, contentID: string, amount: bigint, tokenAddress: string) => {
      setIsPayTokenLoading(true);
      setIsPayTokenSuccess(false);
      setError(null);
      setHash(null);

      if (!address) {
        const err = new Error('Wallet not connected');
        setError(err);
        toast.error('Wallet not connected');
        setIsPayTokenLoading(false);
        throw err;
      }

      if (!authenticated) {
        const err = new Error('User not authenticated');
        setError(err);
        toast.error('User not authenticated');
        setIsPayTokenLoading(false);
        throw err;
      }

      try {
        const walletClient = await getWalletClient();

        // Check and switch network if needed
        const currentChainId = await walletClient.getChainId();
        if (currentChainId !== 1287) {
          toast.info('Please switch to Moonbase Alpha network');
          try {
            await switchToMoonbaseAlpha();
            await new Promise(resolve => setTimeout(resolve, 1000));
          } catch {
            throw new Error('Please switch to Moonbase Alpha (Chain ID: 1287) in your wallet');
          }
        }

        console.log('Simulating payToken transaction...', {
          creator,
          contentID,
          amount: amount.toString(),
          tokenAddress,
        });

        // Simulate
        const { request } = await publicClient.simulateContract({
          address: CONTRACT_ADDRESS,
          abi: ABI,
          functionName: 'payToken',
          args: [creator, contentID, amount, tokenAddress],
          account: address,
        });

        console.log('Token simulation successful, executing...');

        // Execute
        const txHash = await walletClient.writeContract(request);
        setHash(txHash);

        console.log('Token transaction submitted:', txHash);

        // Wait for confirmation
        const receipt = await publicClient.waitForTransactionReceipt({ 
          hash: txHash,
          confirmations: 1
        });

        setIsPayTokenSuccess(receipt.status === 'success');
        
        if (receipt.status === 'success') {
          toast.success('Token payment successful!');
        } else {
          toast.error('Payment transaction failed');
        }

        return {
          hash: txHash,
          receipt,
          success: receipt.status === 'success',
        };
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Token payment failed');
        setError(error);
        console.error('payToken error:', error);
        toast.error(error.message);
        throw error;
      } finally {
        setIsPayTokenLoading(false);
      }
    },
    [publicClient, getWalletClient, address, authenticated, switchToMoonbaseAlpha]
  );

  // Reset success state
  useEffect(() => {
    if (isPayTokenSuccess) {
      const timer = setTimeout(() => setIsPayTokenSuccess(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [isPayTokenSuccess]);

  return {
    payToken,
    isPayTokenLoading,
    isPayTokenSuccess,
    error,
    hash,
  };
}