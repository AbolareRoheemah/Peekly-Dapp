"use client"

import Image from "next/image"
import { useState, useEffect, useRef, useCallback, useMemo } from "react"

// --- REPLACE wagmi with viem hooks and custom viem contract hooks ---
import { useWalletAddress } from "@/hooks/useViemClient"
import {
  useHasPaidViem,
  usePayETHViem,
  usePayToken,
  useApproveToken,
  useTokenAllowance
} from "@/hooks/useContractViem"
import { parseEther } from "viem"

import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { usePrivy } from "@privy-io/react-auth"
import Header from "@/components/header"
import TestContractInteraction from "@/components/TestContractInteraction"

// Supported tokens configuration
const SUPPORTED_TOKENS = [
  {
    symbol: 'ETH',
    name: 'Ethereum',
    address: null,
    decimals: 18,
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    address: process.env.NEXT_PUBLIC_USDC_TOKEN_ADDRESS as `0x${string}`,
    decimals: 6,
  },
]

// Helper to format date
function formatDate(dateString: string) {
  const date = new Date(dateString)
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

function getTokenPrice(postPriceETH: number, tokenSymbol: string) {
  if (tokenSymbol === "USDC") {
    return +(postPriceETH * 4340).toFixed(2)
  }
  return postPriceETH
}

// Helper to check if a file is a video
function isVideoUrl(url: string) {
  if (!url) return false
  return /\.(mp4|webm|ogg|mov|m4v)$/i.test(url)
}

// Types
type User = {
  id: string
  username: string
  address: string
  profileImage: string | null
}

type Post = {
  likeCount: number
  buyersCount: number
  id: string
  user: User
  userId: string
  ipfs: string
  description: string
  price: number
  creatorAddress?: string | undefined
  createdAt: string
  isPurchased?: boolean
  purchaseDate?: string
  isLiked: boolean
  hasBought: boolean
}

// ---- VIEM replacement for post payment status ---
function usePostPaymentStatus(address: string | undefined, postId: string) {
  const {
    data: hasPaidData,
    isLoading: hasPaidLoading,
    error: hasPaidError,
    refetch: refetchHasPaid
  } = useHasPaidViem(address, postId);
  const isPaidByContract = address && hasPaidData ? Boolean(hasPaidData) : false;
  return { isPaidByContract, isLoading: hasPaidLoading, error: hasPaidError, refetch: refetchHasPaid }
}

export default function PostsPage() {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [payingPostId, setPayingPostId] = useState<string | null>(null)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [selectedPost, setSelectedPost] = useState<Post | null>(null)
  const [likingPostId, setLikingPostId] = useState<string | null>(null)
  const [selectedToken, setSelectedToken] = useState(SUPPORTED_TOKENS[0])
  const [mediaModalOpen, setMediaModalOpen] = useState(false)
  const [mediaModalUrl, setMediaModalUrl] = useState<string | null>(null)
  const [mediaModalIsVideo, setMediaModalIsVideo] = useState(false)

  // VIEM hooks:
  const { address, isConnected } = useWalletAddress()
  const { payETH, isLoading: isPayETHLoading, isSuccess: isPayETHSuccess, error: payETHError } = usePayETHViem()
  const { payToken, isPayTokenLoading, isPayTokenSuccess, error: payTokenError } = usePayToken()
  const { approve, isApproveLoading, isApproveSuccess, error: approveError } = useApproveToken()
  const {
    data: getAllowance,
    isPending: isAllowanceLoading
  } = useTokenAllowance(
    selectedToken.address,
    address,
    process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}`
  );

  const router = useRouter()
  const payTokenContractAddress = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}`;

  const { ready, authenticated, user, logout } = usePrivy()
  const [allowance, setAllowance] = useState<bigint>(BigInt(0))
  const [needsApproval, setNeedsApproval] = useState(false)
  const [checkingAllowance, setCheckingAllowance] = useState(false)
  const [approvalCheckedToken, setApprovalCheckedToken] = useState<string | null>(null)
  const [localModalProcessing, setLocalModalProcessing] = useState(false)
  // Ensures all processing states, including modal & viem
  // --- NEW: Only show as processing if local OR any of the viem tx is pending and payment modal is open
  const isAnyTxnLoading = isPayETHLoading || isPayTokenLoading || isApproveLoading;
  const isProcessing = (localModalProcessing || isAnyTxnLoading || !!payingPostId) && paymentModalOpen;

  // For guaranteed modal closing, track closing reason if needed
  const [modalForceCloseFlag, setModalForceCloseFlag] = useState(false)

  // --- Fetch posts ---
  const fetchPosts = async (pageNum: number = 1, limit: number = 20) => {
    try {
      setLoading(true)
      setError(null)
      const params = new URLSearchParams({
        page: pageNum.toString(),
        limit: limit.toString(),
      })
      if (authenticated && user?.wallet?.address) {
        params.append('walletAddress', user.wallet.address)
      }
      const res = await fetch('/api/posts?' + params.toString())
      if (!res.ok) throw new Error("Failed to fetch posts")
      const data = await res.json()
      if (!data.success) throw new Error(data.error || "Failed to fetch posts")
      const loggedInWalletAddress = user?.wallet?.address?.toLowerCase?.()
      setPosts(prev => {
        const mappedPosts = data.posts.map((p: any) => ({
          ...p,
          isLiked: Boolean(p.isLiked || p.isliked),
          likeCount: Number(p.likeCount || 0)
        }))
        // Always show the user's own posts if they are the creator, regardless of payment status
        // We'll remove any potential duplicates by post id later
        let allPosts: Post[] = mappedPosts

        // If user is logged in, filter out posts that are their own so we can ensure they are visible (will merge below)
        let myPosts: Post[] = []
        if (loggedInWalletAddress) {
          myPosts = mappedPosts.filter((post: any) => {
            // Try all variants of creator address (case insensitive)
            const creatorAddr = (post.creatorAddress || post.creator_address || post.user?.address || post.userId || '').toLowerCase?.()
            return creatorAddr && (creatorAddr === loggedInWalletAddress)
          })
        }
        // Merge - dedupe, keeping first instance found from mappedPosts
        // (normally safe unless api doesn't return own posts at all)
        if (myPosts.length > 0) {
          // Ensure myPosts come first for UX (not required)
          const idSet = new Set<string>()
          allPosts = [
            ...myPosts,
            ...mappedPosts.filter((post: any) => {
              if (myPosts.some(p => p.id === post.id)) return false
              return true
            })
          ]
        }
        if (pageNum === 1) return allPosts
        const existingIds = new Set(prev.map(p => p.id))
        const newPosts = allPosts.filter((p: any) => !existingIds.has(p.id))
        return [...prev, ...newPosts]
      })
      setHasMore(data.hasMore)
      setPage(pageNum)
    } catch (err: any) {
      setError(err.message || "Failed to load posts")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (authenticated && user?.wallet?.address) {
      setPosts([]);
      setPage(1);
      setHasMore(true);
    }
    fetchPosts(1)
  }, [address, authenticated, user?.id, user?.wallet?.address])

  // Add global error handler to prevent reloads
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      event.preventDefault()
      return false
    }
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      event.preventDefault()
      return false
    }
    window.addEventListener('error', handleError)
    window.addEventListener('unhandledrejection', handleUnhandledRejection)
    return () => {
      window.removeEventListener('error', handleError)
      window.removeEventListener('unhandledrejection', handleUnhandledRejection)
    }
  }, [])

  // Infinite scroll
  const loaderRef = useRef<HTMLDivElement | null>(null)
  const handleScroll = useCallback(() => {
    if (!hasMore || loading) return
    if (!loaderRef.current) return
    const rect = loaderRef.current.getBoundingClientRect()
    if (rect.top < window.innerHeight + 200) {
      fetchPosts(page + 1)
    }
  }, [hasMore, loading, page, authenticated, user?.id])
  useEffect(() => {
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [handleScroll])

  // Modal close: resets everything modal related
  function closeModal() {
    setLocalModalProcessing(false)
    setPayingPostId(null)
    setPaymentModalOpen(false)
    setSelectedPost(null)
    setModalForceCloseFlag(true)
  }

  // --- Modal watcher: always close on force-close flag, also listen to errors from viem hooks ---
  useEffect(() => {
    if (modalForceCloseFlag) {
      setLocalModalProcessing(false)
      setPaymentModalOpen(false)
      setSelectedPost(null)
      setPayingPostId(null)
      setTimeout(() => setModalForceCloseFlag(false), 50)
    }
  }, [modalForceCloseFlag])

  // Fixed: Always reset isProcessing when tx finishes, regardless of errors/success
  useEffect(() => {
    // If payment modal closed, reset all local states for local modal processing and paying post
    if (!paymentModalOpen && (localModalProcessing || payingPostId)) {
      setLocalModalProcessing(false);
      setPayingPostId(null);
    }
  }, [paymentModalOpen]); // only once per close

  // When user cancels/rejects approve/payment (detected by viem hook error), modal closes and spinner stops
  useEffect(() => {
    if (!paymentModalOpen) return
    if (approveError || payETHError || payTokenError) {
      let msg = (
        approveError?.message ||
        payETHError?.message ||
        payTokenError?.message ||
        (typeof approveError === "string" && approveError) ||
        (typeof payETHError === "string" && payETHError) ||
        (typeof payTokenError === "string" && payTokenError) ||
        ""
      )
      msg = msg?.toLowerCase?.() || ""
      if (
        msg.includes("user rejected") ||
        msg.includes("user denied") ||
        msg.includes("rejected the request")
      ) {
        toast.error("You cancelled the transaction.")
        closeModal()
      } else if (msg) {
        toast.error(msg)
        setLocalModalProcessing(false)
        setPayingPostId(null)
      }
    }
    // eslint-disable-next-line
  }, [approveError, payETHError, payTokenError])

  // --- Modal approval/allowance/states ---
  useEffect(() => {
    const checkAllowance = async () => {
      if (
        !selectedPost ||
        !selectedToken ||
        !selectedToken.address ||
        !address ||
        !payTokenContractAddress
      ) {
        setNeedsApproval(false)
        setAllowance(BigInt(0))
        setApprovalCheckedToken(null)
        return
      }
      setCheckingAllowance(true)
      try {
        const token = SUPPORTED_TOKENS.find(t => t.address === selectedToken.address)
        if (!token) throw new Error("Unsupported token")
        const priceInToken = getTokenPrice(Number(selectedPost.price), token.symbol)
        const amount = BigInt(Math.floor(Number(priceInToken) * Math.pow(10, token.decimals)))
        setAllowance(BigInt(getAllowance ?? 0))
        setApprovalCheckedToken(selectedToken.address)
        setNeedsApproval(Number(getAllowance ?? 0) < Number(amount))
      } catch (err) {
        setNeedsApproval(true)
        setAllowance(BigInt(0))
        setApprovalCheckedToken(selectedToken.address)
      } finally {
        setCheckingAllowance(false)
      }
    }
    if (
      paymentModalOpen &&
      selectedToken &&
      selectedToken.address &&
      address &&
      payTokenContractAddress
    ) {
      checkAllowance()
    } else {
      setNeedsApproval(false)
      setAllowance(BigInt(0))
      setApprovalCheckedToken(null)
    }
    // eslint-disable-next-line
  }, [paymentModalOpen, selectedToken, selectedPost, address, payTokenContractAddress, getAllowance])

  // --- Record post purchase after payment success ---
  useEffect(() => {
    const recordPurchase = async () => {
      // Only trigger on success, ONLY IF payingPostId (user initiated), modal open, and a post is selected
      // Clear processing and payingPostId right after this completes
      if ((isPayETHSuccess || isPayTokenSuccess) && payingPostId && address && selectedPost && paymentModalOpen) {
        await callBuyPostApi({
          userId: selectedPost.user?.id,
          postId: payingPostId,
          amount: selectedPost.price,
          isBasePay: isPayETHSuccess,
        });
        setPosts(prevPosts =>
          prevPosts.map(post =>
            post.id === payingPostId
              ? { ...post, isPurchased: true, purchaseDate: new Date().toISOString() }
              : post
          )
        );
        setPayingPostId(null);
        setLocalModalProcessing(false)
        setPaymentModalOpen(false);
        setSelectedPost(null);
      }
    };
    recordPurchase();
    // eslint-disable-next-line
  }, [isPayETHSuccess, isPayTokenSuccess, payingPostId, address, selectedPost, paymentModalOpen]);

  async function callBuyPostApi({ userId, postId, amount, isBasePay = false }: { userId: string, postId: string, amount: string | number, isBasePay?: boolean }) {
    try {
      const res = await fetch("/api/buy-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, postId, amount, isBasePay }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to record purchase on backend");
    } catch (err: any) {
      toast.error(err.message || "Failed to record purchase on backend");
    }
  }

  // Pay modal entry
  function handlePurchaseClick(post: Post) {
    if (!isConnected || !address) {
      toast("Please sign in and connect your wallet to purchase.")
      return
    }
    if (post.price === 0) {
      setPayingPostId(post.id)
      setSelectedPost(post)
      setLocalModalProcessing(true)
      callBuyPostApi({
        userId: post.user?.id,
        postId: post.id,
        amount: 0,
        isBasePay: true,
      }).then(() => {
        setPosts(prevPosts =>
          prevPosts.map(p =>
            p.id === post.id
              ? { ...p, isPurchased: true, purchaseDate: new Date().toISOString() }
              : p
          )
        )
        setPayingPostId(null)
        setSelectedPost(null)
        setLocalModalProcessing(false)
        toast.success("Free content unlocked!")
      }).catch((err) => {
        toast.error("Failed to unlock free content")
        setPayingPostId(null)
        setSelectedPost(null)
        setLocalModalProcessing(false)
      })
      return
    }
    setSelectedPost(post)
    setPaymentModalOpen(true)
    setSelectedToken(SUPPORTED_TOKENS[0])
    setLocalModalProcessing(false)
    setModalForceCloseFlag(false)
  }

  async function handleApprove() {
    if (!selectedToken || !selectedToken.address || !address || !payTokenContractAddress || !selectedPost) {
      toast.error("Missing information for approval.")
      return
    }
    try {
      setLocalModalProcessing(true)
      const token = SUPPORTED_TOKENS.find(t => t.address === selectedToken.address)
      if (!token) throw new Error("Unsupported token")
      const priceInToken = getTokenPrice(Number(selectedPost.price), token.symbol)
      const amount = BigInt(Math.floor(Number(priceInToken) * Math.pow(10, token.decimals)))
      await approve(selectedToken.address, amount)
      setNeedsApproval(false)
      setAllowance(amount)
    } catch (err: any) {
      toast.error("Approval failed. Please try again.")
      setNeedsApproval(true)
    } finally {
      setLocalModalProcessing(false)
    }
  }

  async function handlePayment(post: Post, tokenAddress: string | null, tokenSymbol: string) {
    if (!isConnected || !address) {
      toast("Please connect your wallet to purchase.")
      return
    }
    setPayingPostId(post.id)
    setLocalModalProcessing(true)
    try {
      if (!tokenAddress) {
        if (!post.creatorAddress) {
          toast.error("Missing creator address for this post.")
          setPayingPostId(null)
          setLocalModalProcessing(false)
          return
        }
        const value = parseEther(post.price.toString())
        await payETH(post.creatorAddress, post.id, value)
      } else {
        const token = SUPPORTED_TOKENS.find(t => t.address === tokenAddress)
        if (!token) throw new Error('Unsupported token')
        const priceInToken = getTokenPrice(Number(post.price), token.symbol)
        const amount = BigInt(Math.floor(Number(priceInToken) * Math.pow(10, token.decimals)))
        if (needsApproval) {
          toast.error("Please approve the token before paying.")
          setPayingPostId(null)
          setLocalModalProcessing(false)
          return
        }
        await payToken(post.user.address, post.id, amount, tokenAddress)
      }
      toast.success(`Payment initiated with ${tokenSymbol}!`)
    } catch (err: any) {
      let msg = err?.message?.toLowerCase?.() || ""
      if (
        msg.includes("user rejected") ||
        msg.includes("user denied transaction signature") ||
        msg.includes("rejected the request")
      ) {
        toast.error("You cancelled the transaction.")
      } else {
        toast.error("Payment failed.")
      }
      setPayingPostId(null)
      setLocalModalProcessing(false)
      closeModal()
    } finally {
      setLocalModalProcessing(false)
    }
  }

  async function handleLike(postId: string, isCurrentlyLiked: boolean, userId: string) {
    if (!isConnected || !address) {
      toast("Please connect your wallet to like posts.")
      return
    }
    const likeUserId = user?.wallet?.address || address;
    if (likingPostId === postId) return
    setLikingPostId(postId)
    try {
      const action = isCurrentlyLiked ? "unlike" : "like"
      const res = await fetch("/api/handle-like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId,
          userId: likeUserId,
          action,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        if (data.error && (data.error.includes("already liked") || data.error.includes("haven't liked"))) {
          toast("Syncing like status...")
          try {
            await fetchPosts(1)
            toast.success("Like status synced!")
          } catch (refreshError) {
            toast.error('Failed to refresh posts')
          }
          return
        }
        throw new Error(data.error || "Failed to update like")
      }
      setPosts(prev =>
        prev.map(p =>
          p.id === postId
            ? {
                ...p,
                isLiked: !isCurrentlyLiked,
                likeCount: isCurrentlyLiked
                  ? Math.max(0, (p.likeCount || 0) - 1)
                  : (p.likeCount || 0) + 1,
              }
            : p
        )
      )
    } catch (err: any) {
      toast.error(err.message || "Failed to update like")
    } finally {
      setLikingPostId(null)
    }
  }

  const blurryImageClass =
    "w-full h-64 sm:h-72 md:h-80 object-contain transition-all duration-300 filter blur-sm saturate-125 brightness-105 scale-102"

  const HeartIcon = ({ filled = false, className = "" }) => (
    filled ? (
      <svg
        className={className}
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="currentColor"
        style={{ color: "#ef4444" }}
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
    ) : (
      <svg
        className={className}
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#ef4444"
        strokeWidth="2"
        style={{ color: "#ef4444" }}
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
    )
  )

  function handleMediaClick(url: string) {
    setMediaModalUrl(url)
    setMediaModalIsVideo(isVideoUrl(url))
    setMediaModalOpen(true)
  }
  function handleCloseMediaModal() {
    setMediaModalOpen(false)
    setMediaModalUrl(null)
    setMediaModalIsVideo(false)
  }

  const PostItem = ({ post }: { post: Post }) => {
    const { isPaidByContract, isLoading: isPaymentStatusLoading } = usePostPaymentStatus(address, post.id);

    // Show all content for user's own posts
    let isPaid = isPaidByContract || post.isPurchased || post.hasBought || post.price === 0;
    const loggedInWalletAddress = user?.wallet?.address?.toLowerCase?.()
    const creatorAddr = (post.creatorAddress || post.creator_address || post.user?.address || post.userId || '').toLowerCase?.()
    if (loggedInWalletAddress && creatorAddr && loggedInWalletAddress === creatorAddr) {
      isPaid = true
    }

    const isVideo = isVideoUrl(post.ipfs)
    const mediaUrl = post.ipfs || "/placeholder.svg"

    // Fix for Processing... stuck on button:
    const isButtonProcessing = !!payingPostId && payingPostId === post.id && paymentModalOpen;

    return (
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden hover:border-purple-400/50 transition-all duration-300 shadow-2xl hover:shadow-purple-500/20">
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-lg overflow-hidden">
            {post.user?.profileImage ? (
              <img
                src={post.user.profileImage}
                alt="Profile"
                className="w-full h-full object-cover"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent) {
                    parent.innerHTML = `<div class="w-full h-full bg-gradient-to-r from-purple-500 to-violet-500 rounded-full flex items-center justify-center text-lg font-bold text-white">${post.user?.id ? post.user.id.slice(-3) : "U"}</div>`;
                  }
                }}
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-r from-purple-500 to-violet-500 rounded-full flex items-center justify-center text-lg font-bold text-white">
                {post.user?.id ? post.user.id.slice(-3) : "U"}
              </div>
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-gray-200 text-sm font-bold truncate max-w-[120px] sm:max-w-[180px]">
              {post.user?.username || post.creatorAddress}
            </span>
            <span className="text-xs text-gray-400 font-medium">{formatDate(post.createdAt)}</span>
          </div>
          <div className="ml-auto text-purple-300 font-bold text-sm flex items-center gap-1">
            <span className="font-black">{post.price}</span>
            <span>ETH</span>
          </div>
        </div>

        <div className="relative">
          {isPaymentStatusLoading && address && (
            <div className="absolute inset-0 bg-black/20 flex items-center justify-center z-10">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
            </div>
          )}
          {isPaid ? (
            <div
              className="cursor-pointer"
              onClick={() => handleMediaClick(mediaUrl)}
              tabIndex={0}
              role="button"
              aria-label="View media"
            >
              {isVideo ? (
                <video
                  src={mediaUrl}
                  controls
                  width={800}
                  height={300}
                  className="w-full h-64 sm:h-72 md:h-80 object-contain transition-all duration-300"
                  style={{ objectFit: "contain" }}
                  poster="/placeholder.svg"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                  }}
                />
              ) : (
                <Image
                  src={mediaUrl}
                  alt="Post content"
                  width={800}
                  height={300}
                  className="w-full h-64 sm:h-72 md:h-80 object-contain transition-all duration-300"
                  style={{ objectFit: "contain" }}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                  }}
                />
              )}
              <div className="hidden w-full h-64 sm:h-72 md:h-80 bg-gray-800 flex items-center justify-center text-gray-400">
                <div className="text-center">
                  <div className="text-4xl mb-2">📁</div>
                  <p>Content not available</p>
                  <p className="text-sm">This content may have been removed</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="relative">
              {isVideo ? (
                <div
                  className="w-full h-64 sm:h-72 md:h-80 bg-black/80 flex items-center justify-center cursor-pointer"
                  onClick={() => handleMediaClick(mediaUrl)}
                  tabIndex={0}
                  role="button"
                  aria-label="View media"
                >
                  <div className="flex flex-col items-center">
                    <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center mb-2">
                      <svg width="40" height="40" fill="none" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="12" fill="#a78bfa" fillOpacity="0.2"/>
                        <polygon points="10,8 16,12 10,16" fill="#a78bfa" />
                      </svg>
                    </div>
                    <span className="text-purple-200 text-lg">Video</span>
                  </div>
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: "linear-gradient(120deg, rgba(80,0,120,0.10) 0%, rgba(0,0,0,0.18) 100%)",
                      backdropFilter: "blur(2px) saturate(1.2)",
                      borderRadius: "inherit",
                    }}
                  />
                </div>
              ) : (
                <div
                  className="cursor-pointer"
                  onClick={() => handleMediaClick(mediaUrl)}
                  tabIndex={0}
                  role="button"
                  aria-label="View media"
                >
                  <Image
                    src={mediaUrl}
                    alt="Post content"
                    width={800}
                    height={300}
                    className={blurryImageClass}
                    style={{
                      objectFit: "contain",
                      filter: "blur(8px) saturate(1.25) brightness(1.05) contrast(1.05)",
                    }}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                    }}
                  />
                  <div className="hidden w-full h-64 sm:h-72 md:h-80 bg-gray-800 flex items-center justify-center text-gray-400">
                    <div className="text-center">
                      <div className="text-4xl mb-2">📁</div>
                      <p>Content not available</p>
                      <p className="text-sm">This content may have been removed</p>
                    </div>
                  </div>
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: "linear-gradient(120deg, rgba(80,0,120,0.10) 0%, rgba(0,0,0,0.18) 100%)",
                      backdropFilter: "blur(2px) saturate(1.2)",
                      borderRadius: "inherit",
                    }}
                  />
                </div>
              )}
            </div>
          )}
          {!isPaid && (
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center">
              <div className="text-center">
                <div className="text-3xl mb-3">🔒</div>
                <p className="text-white font-bold mb-4 text-lg">{post.description}</p>
                <button
                  onClick={() => handlePurchaseClick(post)}
                  className="bg-gradient-to-r from-purple-600 via-violet-600 to-purple-700 hover:from-purple-700 hover:via-violet-700 hover:to-purple-800 px-8 py-4 rounded-xl font-bold text-lg transition-all transform hover:scale-105 shadow-2xl"
                  disabled={isProcessing}
                >
                  {/* New: Use local spinner logic, not global isProcessing */}
                  {payingPostId === post.id && paymentModalOpen
                    ? "Processing..."
                    : post.price === 0
                    ? "Free Content"
                    : `Buy for ${post.price} ETH`
                  }
                </button>
              </div>
            </div>
          )}
          {isPaid && (
            <div className="absolute top-4 right-4 bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-2 rounded-full text-sm font-bold shadow-lg">
              ✓ Owned
            </div>
          )}
        </div>
        <div className="p-4 flex flex-row justify-between items-center gap-4">
          <p className="text-gray-200 leading-relaxed break-words mb-0 flex-1 font-medium">
            {post.buyersCount} {post.buyersCount === 1 ? "peek" : "peeks"}
          </p>
          <div className="flex items-center text-sm text-gray-400 gap-2 flex-shrink-0">
            <button
              aria-label={post.isLiked ? "Unlike" : "Like"}
              className="focus:outline-none flex items-center hover:scale-110 transition-all duration-200 p-1 rounded-full hover:bg-red-500/10"
              style={{
                background: "none",
                border: "none",
                padding: "4px",
                cursor: (likingPostId === post.id) ? "default" : "pointer",
              }}
              disabled={likingPostId === post.id}
              onClick={async (e) => {
                e.preventDefault()
                e.stopPropagation()
                try {
                  const likeUserId = user?.wallet?.address || address || '';
                  await handleLike(post.id, post.isLiked, likeUserId)
                } catch (error) {
                  toast.error('Failed to update like status')
                }
              }}
              type="button"
            >
              <HeartIcon
                filled={!!post.isLiked}
                className={`transition-all duration-200 ${
                  post.isLiked ? "scale-110" : "opacity-80 hover:scale-110"
                }`}
              />
            </button>
            <span className="font-bold">
              {post.likeCount || 0}
            </span>
          </div>
        </div>
      </div>
    )
  }

  // ----------- RENDER -----------
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-500/30 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-violet-500/30 rounded-full blur-3xl animate-pulse delay-1000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-pink-500/20 rounded-full blur-3xl animate-pulse delay-500"></div>
      </div>
      {/* Header */}
      {/* <Header /> */}
      <main className="relative max-w-md md:max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto px-2 sm:px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">
            Your Feed
          </h1>
          <p className="text-gray-400">
            Discover and purchase exclusive content from creators
          </p>
        </div>
        {loading && posts.length === 0 && (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500 mx-auto mb-4"></div>
            <p className="text-gray-300 font-medium">Loading posts...</p>
          </div>
        )}
        {error && (
          <div className="text-center py-12">
            <p className="text-red-400 mb-4 font-medium">{error}</p>
            <button
              onClick={() => fetchPosts(1)}
              className="bg-gradient-to-r from-purple-600 via-violet-600 to-purple-700 hover:from-purple-700 hover:via-violet-700 hover:to-purple-800 px-6 py-3 rounded-xl text-sm font-bold transition-all transform hover:scale-105 shadow-lg"
            >
              Try Again
            </button>
          </div>
        )}
        {!loading && !error && (
          <div className="flex flex-col gap-6">
            {posts.map((post) => (
              <PostItem key={post.id} post={post} />
            ))}
          </div>
        )}
        {hasMore && !loading && (
          <div className="text-center mt-12" ref={loaderRef}>
            <button
              onClick={() => fetchPosts(page + 1)}
              className="bg-white/10 backdrop-blur-sm border border-purple-400/30 text-purple-300 hover:bg-purple-500/20 hover:text-white hover:border-purple-400 px-8 py-4 rounded-xl font-bold transition-all transform hover:scale-105 shadow-lg"
            >
              Load More Posts
            </button>
          </div>
        )}
        {loading && posts.length > 0 && (
          <div className="text-center mt-12">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-500 mx-auto"></div>
          </div>
        )}
      </main>
      {/* --- Payment Modal --- */}
      {selectedPost && paymentModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white">Choose Payment Method</h3>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-white transition-colors text-xl font-bold"
                disabled={isProcessing}
                aria-label="Cancel & close"
                type="button"
              >
                ✕
              </button>
            </div>

            <div className="mb-6">
              <p className="text-gray-300 text-sm mb-4 font-medium">
                Purchase content for <span className="font-bold text-purple-300">{selectedPost.price} ETH</span>
              </p>
              <div className="space-y-3">
                {SUPPORTED_TOKENS.map((token) => {
                  const priceInToken = getTokenPrice(selectedPost.price, token.symbol)
                  return (
                    <button
                      key={token.symbol}
                      onClick={() => setSelectedToken(token)}
                      className={`w-full p-4 rounded-xl border transition-all transform hover:scale-105 ${
                        selectedToken.symbol === token.symbol
                          ? 'border-purple-400 bg-purple-500/20 shadow-lg'
                          : 'border-white/20 bg-white/5 hover:border-purple-400/50 hover:bg-white/10'
                      }`}
                      disabled={isProcessing}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-violet-500 rounded-full flex items-center justify-center text-sm font-bold shadow-lg">
                            {token.symbol.slice(0, 2)}
                          </div>
                          <div className="text-left">
                            <p className="text-white font-bold">{token.name}</p>
                            <p className="text-gray-400 text-sm font-medium">{token.symbol}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-white font-bold">{priceInToken}</p>
                          <p className="text-gray-400 text-sm font-medium">{token.symbol}</p>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
            {selectedToken && selectedToken.address && (
              <div className="mb-4">
                {checkingAllowance || isAllowanceLoading ? (
                  <div className="text-center text-gray-300 text-sm mb-2 font-medium">Checking allowance...</div>
                ) : needsApproval ? (
                  <div className="flex flex-col gap-3">
                    <div className="text-yellow-300 text-sm text-center mb-2 font-bold">
                      You need to approve spending before paying with {selectedToken.symbol}.
                    </div>
                    <button
                      onClick={handleApprove}
                      className="w-full bg-gradient-to-r from-yellow-500 to-yellow-700 hover:from-yellow-600 hover:to-yellow-800 px-6 py-4 rounded-xl font-bold transition-all transform hover:scale-105 shadow-lg"
                      disabled={isProcessing}
                    >
                      {(isApproveLoading || localModalProcessing) ? `Approving ${selectedToken.symbol}...` : `Approve ${selectedToken.symbol}`}
                    </button>
                  </div>
                ) : (
                  <div className="text-green-300 text-sm text-center mb-2 font-bold">
                  </div>
                )}
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={closeModal}
                className="flex-1 bg-white/10 hover:bg-white/20 border border-white/20 text-gray-300 hover:text-white px-6 py-4 rounded-xl font-bold transition-all transform hover:scale-105"
                disabled={isProcessing}
                type="button"
              >
                Cancel
              </button>
              <button
                onClick={() => handlePayment(selectedPost, selectedToken.address, selectedToken.symbol)}
                className="flex-1 bg-gradient-to-r from-purple-600 via-violet-600 to-purple-700 hover:from-purple-700 hover:via-violet-700 hover:to-purple-800 px-6 py-4 rounded-xl font-bold transition-all transform hover:scale-105 shadow-lg"
                disabled={isProcessing}
                type="button"
              >
                {isProcessing
                  ? 'Processing...'
                  : `Pay with ${selectedToken.symbol}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- Media Modal --- */}
      {mediaModalOpen && mediaModalUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80"
          onClick={handleCloseMediaModal}
          style={{ cursor: "zoom-out" }}
        >
          <div
            className="relative max-w-2xl w-full max-h-[90vh] flex items-center justify-center"
            onClick={e => e.stopPropagation()}
          >
            <button
              className="absolute top-2 right-2 z-10 bg-gray-800/80 hover:bg-gray-700 text-white rounded-full p-2"
              onClick={handleCloseMediaModal}
              aria-label="Close"
            >
              <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="6" y1="18" x2="18" y2="6" />
              </svg>
            </button>
            {mediaModalIsVideo ? (
              <video
                src={mediaModalUrl}
                controls
                autoPlay
                className="max-w-full max-h-[80vh] rounded-lg bg-black"
                style={{ background: "#000" }}
              />
            ) : (
              <Image
                src={mediaModalUrl}
                alt="Media"
                width={900}
                height={600}
                className="max-w-full max-h-[80vh] rounded-lg"
                style={{ objectFit: "contain" }}
              />
            )}
          </div>
        </div>
      )}
    </div>
    // content id: 8aeb5728-7b08-4db4-89cd-0beb29e03f87
    // {
    //   "id": "8aeb5728-7b08-4db4-89cd-0beb29e03f87",
    //   "userId": "did:privy:cmeygkkxr006hjf0b4g4q96me",
    //   "ipfs": "https://ipfs.io/ipfs/bafybeick5bexoerlgnicz2yeejahkzswylranpu3vh7d3zhbjqm2tsotyq",
    //   "LikeCount": 3,
    //   "createdAt": "2025-10-08T20:47:44.028Z",
    //   "updatedAt": "2025-10-11T03:36:26.058Z",
    //   "description": "Lunch!",
    //   "creatorAddress": "0x26bcEB614c6fbD75DD01bf2B2C67A77308eAA604",
    //   "price": 0.0001,
    //   "user": {
    //       "id": "did:privy:cmeygkkxr006hjf0b4g4q96me",
    //       "username": "Shruti",
    //       "address": "did:privy:cmeygkkxr006hjf0b4g4q96me",

    // <div>
    //   <TestContractInteraction />
    // </div>
  )
}