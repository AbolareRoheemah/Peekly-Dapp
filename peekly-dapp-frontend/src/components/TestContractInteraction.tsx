'use client';

import { useState, useEffect } from 'react';
import { parseEther } from 'viem';
import { useHasPaidViem, usePayETHViem } from '@/hooks/useContractViem';
import { usePrivy } from '@privy-io/react-auth';
import { useViemClients } from '@/hooks/useViemClient';
import NetworkChecker from './NetworkChecker';

/**
 * Test Component for Viem Contract Interactions (Moonbase Alpha + Privy)
 * 
 * This component demonstrates:
 * 1. Reading from contract (hasPaid)
 * 2. Writing to contract (payETH)
 * 
 * Add this to a page to test your Moonbase Alpha contract integration.
 */
export default function TestContractInteraction() {
  const { login, authenticated, ready } = usePrivy();
  const { address: connectedAddress } = useViemClients();

  // Form inputs
  const [accountAddress, setAccountAddress] = useState('');
  const [contentId, setContentId] = useState('');
  const [creatorAddress, setCreatorAddress] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('0.01');

  // Auto-fill account address when wallet connects
  useEffect(() => {
    if (connectedAddress) {
      setAccountAddress(connectedAddress);
    }
  }, [connectedAddress]);

  // Contract hooks
  const { data: hasPaid, isLoading: isCheckingPayment, error: hasPaidError, refetch } = 
    useHasPaidViem(accountAddress, contentId);

  const { payETH, isLoading: isPaying, isSuccess, txHash, error: paymentError } = usePayETHViem();

  // Handle payment submission
  const handlePayment = async () => {
    if (!creatorAddress || !contentId || !paymentAmount) {
      alert('Please fill in all payment fields');
      return;
    }

    try {
      const value = parseEther(paymentAmount);
      await payETH(creatorAddress, contentId, value);

      // Refetch payment status after successful payment
      if (accountAddress && contentId) {
        setTimeout(() => refetch(), 2000);
      }
    } catch (error) {
      console.error('Payment failed:', error);
    }
  };

  // Tailwind text color for all input fields
  const inputTextColor = 'text-blue-700'; // You can change to the desired color

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      <h1 className="text-3xl font-bold mb-6">Contract Interaction Test (Moonbase Alpha + Privy)</h1>

      {/* Privy Authentication Status */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Wallet Connection Status</h2>
        <div className="space-y-2">
          <p className="text-gray-700">
            <span className="font-medium">Privy Ready:</span>{' '}
            {ready ? '✅ Yes' : '⏳ Loading...'}
          </p>
          <p className="text-gray-700">
            <span className="font-medium">Authenticated:</span>{' '}
            {authenticated ? '✅ Yes' : '❌ No'}
          </p>
          <p className="text-gray-700">
            <span className="font-medium">Connected Address:</span>{' '}
            {connectedAddress ? (
              <code className="bg-white px-2 py-1 rounded text-sm">{connectedAddress}</code>
            ) : (
              'Not connected'
            )}
          </p>

          {!authenticated && ready && (
            <button
              onClick={login}
              className="mt-4 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
            >
              Login with Privy
            </button>
          )}
        </div>
        <div>
            <NetworkChecker />
        </div>
      </div>

      {/* Check Payment Status */}
      <div className="bg-white border rounded-lg p-6 shadow-sm">
        <h2 className="text-xl font-semibold mb-4">Check Payment Status</h2>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Account Address
            </label>
            <input
              type="text"
              value={accountAddress}
              onChange={(e) => setAccountAddress(e.target.value)}
              placeholder="0x..."
              className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${inputTextColor}`}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Content ID
            </label>
            <input
              type="text"
              value={contentId}
              onChange={(e) => setContentId(e.target.value)}
              placeholder="content-123"
              className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${inputTextColor}`}
            />
          </div>

          <button
            onClick={() => refetch()}
            disabled={isCheckingPayment || !accountAddress || !contentId}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {isCheckingPayment ? 'Checking...' : 'Check Payment Status'}
          </button>

          {/* Payment Status Result */}
          {accountAddress && contentId && !isCheckingPayment && (
            <div className={`p-4 rounded-md ${
              hasPaid ? 'bg-green-50 border border-green-200' : 'bg-yellow-50 border border-yellow-200'
            }`}>
              <p className="font-medium text-[red]">
                Payment Status: {hasPaid ? '✅ Paid' : '❌ Not Paid'}
              </p>
            </div>
          )}

          {hasPaidError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-md">
              <p className="text-red-700 text-sm">{hasPaidError.message}</p>
            </div>
          )}
        </div>
      </div>

      {/* Make Payment */}
      <div className="bg-white border rounded-lg p-6 shadow-sm">
        <h2 className="text-xl font-semibold mb-4">Make Payment (DEV/Moonbase Alpha)</h2>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Creator Address
            </label>
            <input
              type="text"
              value={creatorAddress}
              onChange={(e) => setCreatorAddress(e.target.value)}
              placeholder="0x..."
              className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${inputTextColor}`}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Content ID
            </label>
            <input
              type="text"
              value={contentId}
              onChange={(e) => setContentId(e.target.value)}
              placeholder="content-123"
              className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${inputTextColor}`}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Payment Amount (DEV)
            </label>
            <input
              type="text"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              placeholder="0.01"
              className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${inputTextColor}`}
            />
            <p className="text-xs text-gray-500 mt-1">
              Enter amount in DEV (e.g., 0.01 for 0.01 DEV)
            </p>
          </div>

          <button
            onClick={handlePayment}
            disabled={isPaying || !creatorAddress || !contentId || !authenticated}
            className="w-full bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {!authenticated 
              ? 'Please Login First' 
              : isPaying 
              ? 'Processing Payment...' 
              : 'Pay with DEV'}
          </button>

          {/* Transaction Status */}
          {isSuccess && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-md">
              <p className="font-medium text-green-800">✅ Payment Successful!</p>
              {txHash && (
                <p className="text-sm text-green-700 mt-1 break-all">
                  Tx Hash: {txHash}
                </p>
              )}
            </div>
          )}

          {paymentError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-md">
              <p className="text-red-700 text-sm">{paymentError.message}</p>
            </div>
          )}
        </div>
      </div>

      {/* Instructions */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
        <h3 className="font-semibold mb-2">Instructions:</h3>
        <ol className="list-decimal list-inside space-y-2 text-sm text-gray-700">
          <li>Click "Login with Privy" to authenticate</li>
          <li>Connect your wallet through Privy (your address will auto-fill)</li>
          <li>Ensure you're connected to <span className="font-bold">Moonbase Alpha</span> (Chain ID: 1287)</li>
          <li>Get DEV tokens from the <a href="https://faucet.moonbeam.network" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">Moonbase Alpha Faucet</a></li>
          <li>Check if an account has paid for specific content using the first form</li>
          <li>Make a payment using the second form</li>
        </ol>
        
        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
          <p className="text-sm text-yellow-800">
            <strong>Note:</strong> Ensure your Privy wallet is connected to the Moonbase Alpha network. 
            You may need to add/switch networks in your wallet. Native currency is <strong>DEV</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}