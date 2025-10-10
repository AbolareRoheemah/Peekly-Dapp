"use client"

import React, { useState, useRef, useEffect } from "react"
import Image from "next/image"
import { useRouter, usePathname } from "next/navigation"
import { useAccount, useBalance, useSwitchChain } from "wagmi"
import { usePrivy, useWallets } from "@privy-io/react-auth"
import { useSetActiveWallet } from "@privy-io/wagmi"
import { Menu, X, User, Settings, PenTool, FileText } from "lucide-react"

function shorten(address: string, chars = 4) {
  if (!address) return ""
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`
}

const MonoLabel = ({ label }: { label: string }) => (
  <span className="rounded bg-slate-800/80 px-2 py-1 font-mono text-xs text-white">{label}</span>
)

function WalletDropdown({
  open,
  onClose,
  address,
  chain,
  chains,
  switchChain,
  switchNetworkError,
  wallets,
  setActiveWalletAndLogout,
  connectWallet,
  linkWallet,
  privyReady,
  privyAuthenticated,
  logoutPrivy,
}: any) {
  // Get balance for the current address and chain
  const { data: balance, isLoading: balanceLoading, error: balanceError } = useBalance({
    address: address,
    chainId: chain?.id,
  })

  // Click outside to close
  const dropdownRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-transparent">
      <div
        ref={dropdownRef}
        className="mt-20 mr-8 bg-gray-900 border border-purple-900/40 rounded-xl shadow-xl p-5 min-w-[320px] max-w-[95vw]"
        style={{ position: "absolute", right: 0, top: 0 }}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="font-bold text-lg text-purple-300">Wallet</div>
          <button
            className="text-gray-400 hover:text-white text-xl px-2"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <div className="mb-4">
          <div className="text-xs text-gray-400 mb-1">Address</div>
          <div className="flex items-center gap-2">
            <MonoLabel label={shorten(address)} />
          </div>
        </div>
        <div className="mb-4">
          <div className="text-xs text-gray-400 mb-1">Network</div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* {chain && (
              <span className="text-sm text-purple-300 font-semibold">{chain.name}</span>
            )} */}
            {chains &&
              chains.map((x: any) => (
                <button
                  key={x.id}
                  disabled={x.id === chain?.id}
                  onClick={() => {
                    switchChain?.({ chainId: x.id })
                    onClose()
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    x.id === chain?.id
                      ? "bg-purple-700 text-white"
                      : "bg-gray-800 text-purple-200 hover:bg-purple-800"
                  }`}
                  style={{ marginRight: 4, marginBottom: 4 }}
                >
                  {x.name}
                </button>
              ))}
          </div>
          {switchNetworkError && (
            <div className="text-red-400 text-xs mt-2">
              Network switch error: {JSON.stringify(switchNetworkError, null, 2)}
            </div>
          )}
        </div>
        <div className="mb-4">
          <div className="text-xs text-gray-400 mb-1">Balance</div>
          <div className="flex items-center gap-2">
            {balanceLoading ? (
              <span className="text-gray-400 text-xs">Loading...</span>
            ) : balanceError ? (
              <span className="text-red-400 text-xs">Error</span>
            ) : balance ? (
              <span className="text-white font-mono text-sm">
                {parseFloat(balance.formatted).toFixed(4)} {balance.symbol}
              </span>
            ) : (
              <span className="text-gray-400 text-xs">-</span>
            )}
          </div>
        </div>
        <div className="mb-4">
          {/* <div className="text-xs text-gray-400 mb-1">Switch Wallet</div>
          {wallets && wallets.length > 1 ? (
            <div className="flex flex-col gap-2">
              {wallets.map((wallet: any) => (
                <button
                  key={wallet.address}
                  className={`flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    wallet.address === address
                      ? "bg-purple-700 text-white"
                      : "bg-gray-800 text-purple-200 hover:bg-purple-800"
                  }`}
                  onClick={() => setActiveWalletAndLogout(wallet)}
                  disabled={wallet.address === address}
                >
                  <MonoLabel label={shorten(wallet.address)} />
                  {wallet.address === address && <span className="text-green-400">Active</span>}
                </button>
              ))}
            </div>
          ) : (
            <div className="text-gray-400 text-xs">No other wallets connected.</div>
          )} */}
          <div className="flex gap-2 mt-3">
            <button
              className="bg-purple-600 hover:bg-purple-700 px-3 py-1 rounded-lg text-xs font-medium transition-colors"
              onClick={connectWallet}
            >
              Connect Other Wallet
            </button>
            <button
              className="bg-purple-600 hover:bg-purple-700 px-3 py-1 rounded-lg text-xs font-medium transition-colors"
              onClick={linkWallet}
            >
              Link Other Wallet
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-2 mt-4">
          <button
            className="bg-gray-700 hover:bg-gray-800 px-3 py-1 rounded-lg text-xs font-medium transition-colors text-red-400"
            onClick={() => {
              if (logoutPrivy) logoutPrivy()
              onClose()
            }}
          >
            Disconnect Privy (Logout)
          </button>
        </div>
      </div>
    </div>
  )
}

function HamburgerMenu({
  open,
  onClose,
  user,
  router,
  pathname,
  privyReady,
  privyAuthenticated,
  logoutPrivy,
}: {
  open: boolean;
  onClose: () => void;
  user: any;
  router: any;
  pathname: string;
  privyReady: boolean;
  privyAuthenticated: boolean;
  logoutPrivy: () => void;
}) {
  // Click outside to close
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener("click", handleClick)
    return () => document.removeEventListener("click", handleClick)
  }, [open, onClose])

  // Close on escape
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-start bg-transparent">
      <div
        ref={menuRef}
        className="mt-20 ml-8 bg-gray-900 border border-purple-900/40 rounded-xl shadow-xl p-5 min-w-[280px] max-w-[95vw]"
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="font-bold text-lg text-purple-300">Menu</div>
          <button
            className="text-gray-400 hover:text-white text-xl px-2"
            onClick={onClose}
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="space-y-2">
          {privyReady && privyAuthenticated && (
            <button
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                pathname === '/setup-profile' 
                  ? 'bg-purple-800/50 text-white' 
                  : 'hover:bg-purple-800/50 text-white'
              }`}
              onClick={() => {
                router.push("/setup-profile?update=true");
                onClose();
              }}
            >
              <User className="w-5 h-5 text-purple-400" />
              <span>Update Profile</span>
            </button>
          )}
          
          <button
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
              pathname === '/posts' 
                ? 'bg-purple-800/50 text-white' 
                : 'hover:bg-purple-800/50 text-white'
            }`}
            onClick={() => {
              console.log("Posts button clicked");
              router.push("/posts");
              onClose();
            }}
          >
            <Settings className="w-5 h-5 text-purple-400" />
            <span>Posts</span>
          </button>
          
          <button
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
              pathname === '/my-posts' 
                ? 'bg-purple-800/50 text-white' 
                : 'hover:bg-purple-800/50 text-white'
            }`}
            onClick={() => {
              console.log("My Posts button clicked");
              router.push("/my-posts");
              onClose();
            }}
          >
            <FileText className="w-5 h-5 text-purple-400" />
            <span>My Posts</span>
          </button>
          
          {privyReady && privyAuthenticated && (
            <button
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left hover:bg-red-800/50 transition-colors text-red-400"
              onClick={() => {
                logoutPrivy();
                onClose();
              }}
            >
              <X className="w-5 h-5" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Header() {
  const router = useRouter()
  const pathname = usePathname()

  // Privy hooks
  const { 
    ready: privyReady, 
    authenticated: privyAuthenticated, 
    connectWallet, 
    linkWallet, 
    logout,
    user
  } = usePrivy()

  // Debug logging
  console.log("Header rendered - pathname:", pathname, "ready:", privyReady, "authenticated:", privyAuthenticated)
  console.log("Header visibility check - isSignInPage:", pathname === '/sign-in')
  const { wallets = [] } = useWallets()
  const { setActiveWallet } = useSetActiveWallet()

  // Wagmi hooks
  const { address, isConnected, chain } = useAccount()
  const { chains, error: switchNetworkError, switchChain } = useSwitchChain()

  // Use consistent address source (same as posts page)
  const displayAddress = user?.wallet?.address || address
  
  // Debug logging for address consistency
  useEffect(() => {
    if (privyReady && privyAuthenticated) {
      console.log('Header - User data:', {
        privyUserId: user?.id,
        privyWalletAddress: user?.wallet?.address,
        wagmiAddress: address,
        displayAddress,
        isConnected,
        authenticated: privyAuthenticated
      });
    }
  }, [user?.id, user?.wallet?.address, address, displayAddress, isConnected, privyAuthenticated, privyReady]);

  // Dropdown state
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [hamburgerOpen, setHamburgerOpen] = useState(false)

  // Hide header content on sign-in page
  const isSignInPage = pathname === '/sign-in'
  
  console.log("Header visibility check - isSignInPage:", isSignInPage, "privyReady:", privyReady, "privyAuthenticated:", privyAuthenticated)

  // Close dropdown on escape
  useEffect(() => {
    if (!dropdownOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropdownOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [dropdownOpen])

  // Handler for logging out privy
  const handleLogoutPrivy = async () => {
    if (logout) {
      await logout()
      // Force refresh to ensure all components update
      window.location.reload()
    }
  }

  // Handler for switching wallet: set active wallet, then logout and redirect to sign-in
  const handleSetActiveWalletAndLogout = async (wallet: any) => {
    if (setActiveWallet) {
      await setActiveWallet(wallet)
    }
    await handleLogoutPrivy()
  }

  return (
    <header className="border-b border-purple-900/30 bg-black/50 backdrop-blur-sm sticky top-0 z-10">
      <div className="max-w-md md:max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
        {!isSignInPage && (
          <div className="flex items-center gap-3">
            {/* Hamburger Menu Button */}
            {privyReady && privyAuthenticated && (
              <button
                className="p-2 rounded-lg hover:bg-purple-800/50 transition-colors"
                onClick={() => {
                  console.log("Hamburger button clicked on pathname:", pathname);
                  setHamburgerOpen(true);
                }}
                aria-label="Open menu"
              >
                <Menu className="w-6 h-6 text-purple-400" />
              </button>
            )}
            <Image src="/peekly_improved2.png" alt="Peekly" width={120} height={40} className="h-10 w-auto" />
          </div>
        )}
        {!isSignInPage && (
          <div className="flex items-center gap-2">
            {privyReady && privyAuthenticated && isConnected && displayAddress ? (
              <>
                <button
                  className="bg-purple-600 hover:bg-purple-700 p-2 rounded-lg transition-colors"
                  onClick={() => router.push("/create")}
                  title="Create Post"
                >
                  <PenTool className="w-5 h-5 text-white" />
                </button>
                <button
                  className="flex items-center gap-2 bg-gray-800 hover:bg-purple-800 px-3 py-2 rounded-lg text-xs font-medium transition-colors border border-purple-900/40"
                  onClick={() => setDropdownOpen((v) => !v)}
                  title="Wallet"
                >
                  <MonoLabel label={shorten(displayAddress)} />
                  <svg width="16" height="16" fill="none" className="ml-1" viewBox="0 0 20 20">
                    <path d="M7 7l3 3 3-3" stroke="#a78bfa" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
              </>
            ) : (
              <button
                className="bg-gradient-to-r from-purple-600 to-violet-600 text-white px-6 py-2 rounded-lg font-semibold hover:from-purple-700 hover:to-violet-700 transition-all duration-300"
                onClick={() => router.push("/sign-in")}
              >
                Sign In
              </button>
            )}
          </div>
        )}
      </div>
      <WalletDropdown
        open={dropdownOpen}
        onClose={() => setDropdownOpen(false)}
        address={displayAddress}
        chain={chain}
        chains={chains}
        switchChain={switchChain}
        switchNetworkError={switchNetworkError}
        wallets={wallets}
        setActiveWalletAndLogout={handleSetActiveWalletAndLogout}
        connectWallet={connectWallet}
        linkWallet={linkWallet}
        privyReady={privyReady}
        privyAuthenticated={privyAuthenticated}
        logoutPrivy={handleLogoutPrivy}
      />
      <HamburgerMenu
        open={hamburgerOpen}
        onClose={() => setHamburgerOpen(false)}
        user={user}
        router={router}
        pathname={pathname}
        privyReady={privyReady}
        privyAuthenticated={privyAuthenticated}
        logoutPrivy={handleLogoutPrivy}
      />
    </header>
  )
}
