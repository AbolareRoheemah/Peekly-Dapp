import { PublicClient, WalletClient } from 'viem';
import { ABI } from '@/app/abi'; // Your existing ABI
import { toast } from 'sonner';

const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}`;

// ============================================
// READ FUNCTIONS
// ============================================

/**
 * Check if an account has paid for specific content
 * @param publicClient - Viem public client instance
 * @param account - User's wallet address
 * @param contentID - Content identifier
 * @returns boolean indicating if payment was made
 */
export async function readHasPaid(
  publicClient: PublicClient,
  account: string,
  contentID: string
): Promise<boolean> {
  try {
    const result = await publicClient.readContract({
      address: CONTRACT_ADDRESS,
      abi: ABI,
      functionName: 'hasPaid',
      args: [account, contentID],
    });
    
    return result as boolean;
  } catch (error) {
    console.error('Error reading hasPaid:', error);
    throw new Error(`Failed to check payment status: ${parseContractError(error)}`);
  }
}

/**
 * Read platform fee percentage
 */
export async function readPlatformFeePercent(publicClient: PublicClient): Promise<bigint> {
  try {
    const result = await publicClient.readContract({
      address: CONTRACT_ADDRESS,
      abi: ABI,
      functionName: 'platformFeePercent',
    });
    
    return result as bigint;
  } catch (error) {
    console.error('Error reading platformFeePercent:', error);
    throw error;
  }
}

/**
 * Read fee recipient address
 */
export async function readFeeRecipient(publicClient: PublicClient): Promise<string> {
  try {
    const result = await publicClient.readContract({
      address: CONTRACT_ADDRESS,
      abi: ABI,
      functionName: 'feeRecipient',
    });
    
    return result as string;
  } catch (error) {
    console.error('Error reading feeRecipient:', error);
    throw error;
  }
}

// ============================================
// WRITE FUNCTIONS
// ============================================

/**
 * Pay with native ETH/PAS for content
 * @param publicClient - Viem public client for simulation
 * @param walletClient - Viem wallet client for signing
 * @param creator - Creator's wallet address
 * @param contentID - Content identifier
 * @param value - Payment amount in wei (bigint)
 * @returns Transaction receipt
 */
export async function writePayETH(
  publicClient: PublicClient,
  walletClient: WalletClient,
  creator: string,
  contentID: string,
  value: bigint
) {
  const account = walletClient.account;
  
  if (!account) {
    throw new Error('No account connected');
  }

  try {
    console.log('Simulating payETH transaction...', {
      creator,
      contentID,
      value: value.toString(),
      from: account.address,
    });

    // Step 1: Simulate the transaction to catch errors before sending
    const { request } = await publicClient.simulateContract({
      address: CONTRACT_ADDRESS,
      abi: ABI,
      functionName: 'payETH',
      args: [creator, contentID],
      value, // Native token value
      account: account.address,
    });

    console.log('Simulation successful, executing transaction...');

    // Step 2: Execute the actual transaction
    const hash = await walletClient.writeContract(request);
    
    console.log('Transaction submitted:', hash);

    // Step 3: Wait for transaction confirmation
    const receipt = await publicClient.waitForTransactionReceipt({ 
      hash,
      confirmations: 1, // Wait for 1 confirmation
    });

    console.log('Transaction confirmed:', receipt);
    toast.success('Transaction confirmed')
    
    return {
      hash,
      receipt,
      success: receipt.status === 'success',
    };
  } catch (error) {
    console.error('payETH transaction failed:', error);
    throw new Error(`Payment failed: ${parseContractError(error)}`);
  }
}

/**
 * Pay with ERC20 tokens for content
 * @param publicClient - Viem public client
 * @param walletClient - Viem wallet client
 * @param creator - Creator's wallet address
 * @param contentID - Content identifier
 * @param amount - Token amount (bigint)
 * @param tokenAddress - ERC20 token contract address
 */
export async function writePayToken(
  publicClient: PublicClient,
  walletClient: WalletClient,
  creator: string,
  contentID: string,
  amount: bigint,
  tokenAddress: string
) {
  const account = walletClient.account;
  
  if (!account) {
    throw new Error('No account connected');
  }

  try {
    console.log('Simulating payToken transaction...', {
      creator,
      contentID,
      amount: amount.toString(),
      tokenAddress,
      from: account.address,
    });

    // Simulate
    const { request } = await publicClient.simulateContract({
      address: CONTRACT_ADDRESS,
      abi: ABI,
      functionName: 'payToken',
      args: [creator, contentID, amount, tokenAddress],
      account: account.address,
    });

    console.log('Token simulation successful, executing transaction...');

    // Execute
    const hash = await walletClient.writeContract(request);
    
    console.log('Token transaction submitted:', hash);

    // Wait for confirmation
    const receipt = await publicClient.waitForTransactionReceipt({ 
      hash,
      confirmations: 1,
    });

    console.log('Token transaction confirmed:', receipt);
    
    return {
      hash,
      receipt,
      success: receipt.status === 'success',
    };
  } catch (error) {
    console.error('payToken transaction failed:', error);
    throw new Error(`Token payment failed: ${parseContractError(error)}`);
  }
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Parse contract errors into readable messages
 */
function parseContractError(error: any): string {
  if (!error) return 'Unknown error';
  if (typeof error === 'string') return error;
  
  // Viem specific error handling
  if (error.shortMessage) return error.shortMessage;
  if (error.message) return error.message;
  if (error.cause?.message) return error.cause.message;
  if (error.reason) return error.reason;
  
  // Contract revert errors
  if (error.data?.message) return error.data.message;
  
  return JSON.stringify(error);
}

/**
 * Extract first sentence from error message
 */
export function firstSentence(str: string): string {
  if (!str) return '';
  const idx = str.indexOf('.');
  if (idx === -1) return str;
  return str.slice(0, idx + 1);
}