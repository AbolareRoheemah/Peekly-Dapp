import { PublicClient, WalletClient } from 'viem';
import { ABI } from '@/app/abi'; // Your existing ABI

const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}`;

// ======================
// READ FUNCTIONS
// ======================

/**
 * Check if a user has paid for specific content
 * @param publicClient - Viem public client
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
    const data = await publicClient.readContract({
      address: CONTRACT_ADDRESS,
      abi: ABI,
      functionName: 'hasPaid',
      args: [account, contentID],
    });
    
    return data as boolean;
  } catch (error) {
    console.error('Error reading hasPaid:', error);
    throw error;
  }
}

// ======================
// WRITE FUNCTIONS
// ======================

/**
 * Pay for content using native ETH/PAS token
 * @param publicClient - Viem public client for simulation
 * @param walletClient - Viem wallet client for signing
 * @param creator - Creator's wallet address
 * @param contentID - Content identifier
 * @param value - Amount to pay in wei (as bigint)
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
    console.log('Simulating payETH transaction...');
    
    // Step 1: Simulate the transaction first to catch errors
    const { request } = await publicClient.simulateContract({
      address: CONTRACT_ADDRESS,
      abi: ABI,
      functionName: 'payETH',
      args: [creator, contentID],
      value: value,
      account: account.address,
    });

    console.log('Simulation successful, executing transaction...');

    // Step 2: Execute the actual transaction
    const hash = await walletClient.writeContract(request);
    
    console.log('Transaction submitted:', hash);

    // Step 3: Wait for transaction confirmation
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    
    console.log('Transaction confirmed:', receipt);
    
    return receipt;
  } catch (error) {
    console.error('Error in payETH:', error);
    throw error;
  }
}