"use client";
import { useLogin, usePrivy } from "@privy-io/react-auth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createUser } from "../action";
import { ArrowRight, Sparkles, DollarSign } from "lucide-react";
import Image from "next/image";
import { moonbaseAlpha } from "viem/chains";

export function SignInButton() {
  const { ready, authenticated, logout } = usePrivy();
  const router = useRouter();
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Detect mobile device on mount
  useEffect(() => {
    const checkMobile = () => {
      const userAgent = navigator.userAgent;
      const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
      const isMetaMaskMobile = userAgent.includes('MetaMaskMobile');
      setIsMobile(isMobileDevice || isMetaMaskMobile);
    };
    
    checkMobile();
  }, []);

  // Function to switch to Moonbase Alpha network
  const switchToMoonbaseAlpha = async () => {
    try {
      if (typeof window !== 'undefined' && window.ethereum) {
        await (window.ethereum as any).request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: `0x${moonbaseAlpha.id.toString(16)}` }],
        });
      }
    } catch (switchError: any) {
      // This error code indicates that the chain has not been added to MetaMask
      if (switchError.code === 4902) {
        try {
          if (window.ethereum) {
            await (window.ethereum as any).request({
              method: 'wallet_addEthereumChain',
              params: [
                {
                  chainId: `0x${moonbaseAlpha.id.toString(16)}`,
                  chainName: moonbaseAlpha.name,
                  nativeCurrency: {
                    name: moonbaseAlpha.nativeCurrency.name,
                    symbol: moonbaseAlpha.nativeCurrency.symbol,
                    decimals: moonbaseAlpha.nativeCurrency.decimals,
                  },
                  rpcUrls: moonbaseAlpha.rpcUrls.default.http,
                  blockExplorerUrls: moonbaseAlpha.blockExplorers ? [moonbaseAlpha.blockExplorers.default.url] : undefined,
                },
              ],
            });
          }
        } catch (addError) {
          console.error('Failed to add Moonbase Alpha network:', addError);
        }
      } else {
        console.error('Failed to switch to Moonbase Alpha network:', switchError);
      }
    }
  };

  // Mobile-specific connection handler
  const handleMobileConnection = async () => {
    try {
      // For mobile, try to open MetaMask directly
      if (typeof window !== 'undefined') {
        // Check if we're in MetaMask mobile browser
        if (window.ethereum && window.ethereum.isMetaMask) {
          // We're in MetaMask mobile, use direct connection
          await (window.ethereum as any).request({ method: 'eth_requestAccounts' });
          await switchToMoonbaseAlpha();
          return;
        }
        
        // Try to open MetaMask app via deep link
        const metamaskDeepLink = `https://metamask.app.link/dapp/${window.location.hostname}${window.location.pathname}`;
        
        // Open in new tab/window
        const newWindow = window.open(metamaskDeepLink, '_blank');
        
        if (!newWindow) {
          // Popup blocked, try alternative approach
          window.location.href = metamaskDeepLink;
        }
        
        // Set a timeout to fallback to normal Privy login
        setTimeout(() => {
          login();
        }, 3000);
      }
    } catch (error) {
      console.error('Mobile connection failed:', error);
      // Fallback to normal Privy login
      login();
    }
  };

  const { login } = useLogin({
    onComplete: async (user) => {
      try {
        setIsCreatingUser(true);
        
        // Automatically switch to Moonbase Alpha network after wallet connection
        await switchToMoonbaseAlpha();
        
        const userAddress = user.user.wallet?.address || "";
        
        console.log("Sign-in onComplete - User ID:", user.user.id);
        console.log("Sign-in onComplete - User Address:", userAddress);
        
        // Always try to create user (will handle duplicates gracefully)
        try {
          const createdUser = await createUser(user.user.id, userAddress);
          console.log("User created/updated successfully:", createdUser);
          
          // Check if user has a complete profile
          const isNewUser = !createdUser.username;
          console.log("Is new user (no username):", isNewUser);
          
          if (isNewUser) {
            // Redirect new users to setup profile
            console.log("Redirecting new user to setup profile");
            router.push("/setup-profile");
          } else {
            // Redirect existing users to posts
            console.log("Redirecting existing user to posts");
            router.push("/posts");
          }
        } catch (err) {
          // User might already exist, which is fine
          console.log("User might already exist:", err);
          // Still redirect to posts as fallback
          router.push("/posts");
        }
      } catch (err) {
        console.error("Error in sign-in flow:", err);
        // Fallback to posts on error
        router.push("/posts");
      } finally {
        setIsCreatingUser(false);
      }
    },
    onError: (err) => {
      console.error("login error", err);
      // Provide user-friendly error message
      if (err === "exited_auth_flow") {
        console.log("User cancelled the authentication flow");
      } else {
        console.log("Authentication error:", err);
      }
    },
  });

  useEffect(() => {
    // Only redirect if already authenticated, don't auto-trigger login
    if (ready && authenticated && !isCreatingUser) {
      router.push("/posts");
    }
  }, [ready, authenticated, isCreatingUser]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 relative overflow-hidden">
      {/* Enhanced Background Effects */}
      <div className="absolute inset-0">
        {/* Animated gradient orbs */}
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-purple-500 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-violet-500 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-pink-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse"></div>
      </div>

      <main className="relative z-10 flex items-center justify-center min-h-screen px-6 py-8 -mt-8">
        <div className="max-w-5xl mx-auto grid lg:grid-cols-2 gap-8 items-center">
          {/* Left Side - Hero Content */}
          <div className="text-center lg:text-left space-y-8">
            {/* Enhanced Logo Section */}
            <div className="flex justify-center lg:justify-start">
              <div className="relative group">
                {/* Glow effect behind logo */}
                <div className="absolute inset-0 bg-purple-500/30 rounded-full blur-3xl scale-200 group-hover:scale-225 transition-transform duration-500"></div>
                <div className="relative z-10 drop-shadow-2xl group-hover:scale-105 transition-transform duration-300 overflow-hidden">
                  <Image 
                    src="/peekly_improved2.png" 
                    alt="Peekly Logo" 
                    width={400} 
                    height={160} 
                    className="h-32 w-auto object-contain object-left" 
                  />
                </div>
              </div>
            </div>

            {/* Hero Section */}
            <div className="space-y-4 -mt-4">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-black text-white leading-tight tracking-tight">
                Monetize your
                <span className="bg-gradient-to-r from-purple-400 via-violet-400 to-pink-400 bg-clip-text text-transparent block mt-2 font-black">
                  content
                </span>
              </h1>
              <p className="text-xl text-gray-200 leading-relaxed max-w-lg font-medium tracking-wide">
                Create, share, and earn from your digital content with blockchain technology.
              </p>
              
              {/* Value propositions */}
              <div className="flex flex-wrap justify-center lg:justify-start gap-4">
                <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-full px-4 py-2 border border-white/20 hover:bg-white/20 transition-all duration-300">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span className="text-white font-medium text-sm">Easy</span>
                </div>
                <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-full px-4 py-2 border border-white/20 hover:bg-white/20 transition-all duration-300">
                  <DollarSign className="w-4 h-4 text-green-400" />
                  <span className="text-white font-medium text-sm">Profitable</span>
                </div>
                <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-full px-4 py-2 border border-white/20 hover:bg-white/20 transition-all duration-300">
                  <Sparkles className="w-4 h-4 text-blue-400" />
                  <span className="text-white font-medium text-sm">Secure</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side - Sign-in Card */}
          <div className="flex justify-center lg:justify-start">
            <div className="bg-white/5 backdrop-blur-xl rounded-3xl p-8 border border-white/10 w-full max-w-md shadow-2xl">
              <div className="text-center mb-8">
                <h2 className="text-3xl font-black text-white mb-3 tracking-tight">Get Started</h2>
                <p className="text-gray-300 font-medium tracking-wide">Sign in to begin your journey</p>
              </div>

              <div className="space-y-6">
                {authenticated ? (
                  <div className="text-center">
                    <div className="bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-500/30 rounded-2xl p-6 mb-6">
                      <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                        <span className="text-white text-2xl">✓</span>
                      </div>
                      <p className="text-green-400 font-bold text-xl mb-2">You're signed in!</p>
                      <p className="text-gray-300 text-sm">Ready to start creating content</p>
                    </div>
                    <button
                      onClick={async () => {
                        await logout()
                        // Force refresh to ensure header updates
                        window.location.reload()
                      }}
                      className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white py-4 rounded-2xl font-bold transition-all duration-300 transform hover:scale-105 shadow-lg cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={isMobile ? handleMobileConnection : login}
                    disabled={!ready || isCreatingUser}
                    className="w-full bg-gradient-to-r from-purple-600 via-violet-600 to-purple-700 text-white py-5 rounded-2xl font-bold text-lg hover:from-purple-700 hover:via-violet-700 hover:to-purple-800 transition-all duration-300 transform hover:scale-105 disabled:opacity-60 disabled:transform-none flex items-center justify-center gap-3 shadow-2xl tracking-wide cursor-pointer"
                  >
                    {isCreatingUser ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Signing In...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <span>{isMobile ? "Open MetaMask" : "Sign In with Privy"}</span>
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}