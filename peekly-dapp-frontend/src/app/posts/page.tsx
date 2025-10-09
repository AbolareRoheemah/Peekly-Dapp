"use client"

import Image from "next/image"
import { useState, useEffect, useRef, useCallback } from "react"
import { useAccount } from "wagmi"
import { usePayETH, usePayToken, useHasPaid, useApproveToken, useTokenAllowance } from "@/hooks/use-contracts"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { usePrivy } from "@privy-io/react-auth"
import Header from "@/components/header"

// Supported tokens configuration
const SUPPORTED_TOKENS = [
  {
    symbol: 'ETH',
    name: 'Ethereum',
    address: null, // null for native ETH
    decimals: 18,
  },
  {
    symbol: 'LSK',
    name: 'Lisk',
    address: process.env.NEXT_PUBLIC_LSK_TOKEN_ADDRESS as `0x${string}`,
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

// Helper to get price in selected token
function getTokenPrice(postPriceETH: number, tokenSymbol: string) {
  if (tokenSymbol === "LSK") {
    return +(postPriceETH * 4800).toFixed(2)
  }
  if (tokenSymbol === "USDC") {
    return +(postPriceETH * 4340).toFixed(2)
  }
  return postPriceETH
}

// Helper to check if a file is a video
function isVideoUrl(url: string) {
  if (!url) return false
  // Check for common video extensions
  return /\.(mp4|webm|ogg|mov|m4v)$/i.test(url)
}

// Type for post (based on API response)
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

// Custom hook to check payment status for a specific post
function usePostPaymentStatus(address: string | undefined, postId: string) {
  const { 
    data: hasPaidData, 
    isPending: hasPaidPending,
    error: hasPaidError,
    refetch: refetchHasPaid
  } = useHasPaid(
    address || "", 
    postId
  );

  // Return the payment status, defaulting to false if not connected or data unavailable
  const isPaidByContract = address && hasPaidData ? Boolean(hasPaidData) : false;
  
  return {
    isPaidByContract,
    isLoading: hasPaidPending,
    error: hasPaidError,
    refetch: refetchHasPaid
  };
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

  // Modal for viewing media
  const [mediaModalOpen, setMediaModalOpen] = useState(false)
  const [mediaModalUrl, setMediaModalUrl] = useState<string | null>(null)
  const [mediaModalIsVideo, setMediaModalIsVideo] = useState(false)

  const { address, isConnected } = useAccount()
  const { payETH, isPayETHLoading, isPayETHSuccess } = usePayETH()
  const { payToken, isPayTokenLoading, isPayTokenSuccess } = usePayToken()
  const { approve, isApproveLoading, isApproveSuccess } = useApproveToken()
  const router = useRouter()
  const payTokenContractAddress = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}`;
  const { 
    data: getAllowance, 
    isPending: isAllowanceLoading 
  } = useTokenAllowance(
    selectedToken.address, 
    address ?? "", 
    payTokenContractAddress
  );

  // Use Privy for authentication and wallet info
  const { ready, authenticated, user, logout } = usePrivy()

  // State for allowance and approval
  const [allowance, setAllowance] = useState<bigint>(BigInt(0))
  const [needsApproval, setNeedsApproval] = useState(false)
  const [checkingAllowance, setCheckingAllowance] = useState(false)
  const [approvalCheckedToken, setApprovalCheckedToken] = useState<string | null>(null)

  // Fetch posts from API
  const fetchPosts = async (pageNum: number = 1, limit: number = 20) => {
    try {
      setLoading(true)
      setError(null)
      const params = new URLSearchParams({
        page: pageNum.toString(),
        limit: limit.toString(),
      })
      
      // Include wallet address for like status if authenticated
      if (authenticated && user?.wallet?.address) {
        // Double-check that we're using the correct user data
        console.log('Current user data:', {
          privyUserId: user.id,
          privyWalletAddress: user.wallet.address,
          wagmiAddress: address,
          isConnected,
          authenticated
        });
        
        params.append('walletAddress', user.wallet.address)
        // Don't append userId - we want all posts in the feed, not just user's posts
        console.log('Fetching posts with wallet address:', user.wallet.address)
        console.log('User object:', { id: user.id, address: user.wallet.address })
      } else {
        console.log('Fetching posts without wallet address (not authenticated)')
        console.log('Auth state:', { authenticated, user: user?.id, address: user?.wallet?.address })
      }
      
      const res = await fetch('/api/posts?' + params.toString())
      if (!res.ok) throw new Error("Failed to fetch posts")
      const data = await res.json()
      console.log('Posts API response:', data)
      if (!data.success) throw new Error(data.error || "Failed to fetch posts")
      
      // Log like data for debugging
      if (data.posts && data.posts.length > 0) {
        console.log(`Like data for page ${pageNum}, first post:`, {
          isLiked: data.posts[0].isLiked,
          isliked: data.posts[0].isliked, // Check if it's lowercase
          likeCount: data.posts[0].likeCount,
          LikeCount: data.posts[0].LikeCount, // Check if it's capitalized
          fullPost: data.posts[0] // Show full post object
        })
        
        // Check for problematic URLs that might be causing 404 errors
        data.posts.forEach((post: any, index: number) => {
          if (post.ipfs) {
            // Replace test_ipfs_hash URLs
            if (post.ipfs === 'test_ipfs_hash') {
              console.warn(`Found test_ipfs_hash URL in post ${index}:`, post.ipfs)
              post.ipfs = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgdmlld0JveD0iMCAwIDQwMCAzMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSI0MDAiIGhlaWdodD0iMzAwIiBmaWxsPSIjNjM2NmYxIi8+Cjx0ZXh0IHg9IjIwMCIgeT0iMTUwIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMjQiIGZpbGw9IndoaXRlIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iLjNlbSI+VGVzdCBDb250ZW50PC90ZXh0Pgo8L3N2Zz4K'
              console.log(`Replaced test_ipfs_hash with data URI for post ${index}`)
            }
            // Replace via.placeholder.com URLs that are causing DNS errors
            else if (post.ipfs.includes('via.placeholder.com')) {
              console.warn(`Found via.placeholder.com URL in post ${index}:`, post.ipfs)
              post.ipfs = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgdmlld0JveD0iMCAwIDQwMCAzMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSI0MDAiIGhlaWdodD0iMzAwIiBmaWxsPSIjNjM2NmYxIi8+Cjx0ZXh0IHg9IjIwMCIgeT0iMTUwIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMjQiIGZpbGw9IndoaXRlIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iLjNlbSI+VGVzdCBDb250ZW50PC90ZXh0Pgo8L3N2Zz4K'
              console.log(`Replaced via.placeholder.com with data URI for post ${index}`)
            }
          }
        })
      }
      
      setPosts(prev => {
        // Map all posts from API with proper data structure
        const mappedPosts = data.posts.map((p: any) => {
          // Debug the raw data for each post
          console.log(`Mapping post ${p.id}:`, {
            rawIsLiked: p.isLiked,
            rawIsliked: p.isliked,
            rawLikeCount: p.likeCount,
            rawLikeCountCapital: p.LikeCount
          })
          
          return {
            ...p,
            isLiked: Boolean(p.isLiked || p.isliked), // Ensure boolean conversion
            likeCount: Number(p.likeCount || 0) // Use only the dynamically calculated likeCount
          }
        })
        
        // Log like data for all posts to debug pagination
        if (pageNum > 1) {
          console.log(`Pagination like data for page ${pageNum}:`, mappedPosts.map((p: any) => ({
            id: p.id,
            isLiked: p.isLiked,
            likeCount: p.likeCount
          })))
        }
        
        // Debug the final mapped data for the first post
        if (mappedPosts.length > 0) {
          console.log(`Final mapped data for first post:`, {
            id: mappedPosts[0].id,
            isLiked: mappedPosts[0].isLiked,
            likeCount: mappedPosts[0].likeCount
          })
        }
        
        // Debug all posts to check for any with isLiked: true
        const likedPosts = mappedPosts.filter((p: any) => p.isLiked === true)
        if (likedPosts.length > 0) {
          console.log(`Found ${likedPosts.length} liked posts:`, likedPosts.map((p: any) => ({
            id: p.id,
            isLiked: p.isLiked,
            likeCount: p.likeCount
          })))
        }
        
        
        // If this is page 1, replace all posts. Otherwise, append new posts
        if (pageNum === 1) {
          return mappedPosts
        } else {
          // Avoid duplicates if API returns overlapping posts
          const existingIds = new Set(prev.map(p => p.id))
          const newPosts = mappedPosts.filter((p: any) => !existingIds.has(p.id))
          return [...prev, ...newPosts]
        }
      })
      setHasMore(data.hasMore)
      setPage(pageNum)
    } catch (err: any) {
      setError(err.message || "Failed to load posts")
      console.error("Error loading posts:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    console.log('useEffect triggered - user changed:', {
      authenticated,
      userId: user?.id,
      walletAddress: user?.wallet?.address,
      address
    });
    
    // Reset posts state when user changes to prevent stale data
    if (authenticated && user?.wallet?.address) {
      setPosts([]);
      setPage(1);
      setHasMore(true);
    }
    
    fetchPosts(1)
  }, [address, authenticated, user?.id, user?.wallet?.address]) // Refetch when wallet connects or user changes

  // Add global error handler to prevent page reloads
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      console.error('Global error caught:', event.error)
      event.preventDefault()
      return false
    }
    
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.error('Unhandled promise rejection:', event.reason)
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

  // Infinite scroll: load more when near bottom
  const loaderRef = useRef<HTMLDivElement | null>(null)
  const handleScroll = useCallback(() => {
    if (!hasMore || loading) return
    if (!loaderRef.current) return
    const rect = loaderRef.current.getBoundingClientRect()
    if (rect.top < window.innerHeight + 200) {
      fetchPosts(page + 1)
    }
  }, [hasMore, loading, page, authenticated, user?.id]) // Add dependencies for like data

  useEffect(() => {
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [handleScroll])

  // Helper to call buy-post API after successful contract payment
  const callBuyPostApi = async ({
    userId,
    postId,
    amount,
    isBasePay = false,
  }: {
    userId: string,
    postId: string,
    amount: string | number,
    isBasePay?: boolean,
  }) => {
    try {
      const res = await fetch("/api/buy-post", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          postId,
          amount,
          isBasePay,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to record purchase on backend");
      }
      // Optionally: toast.success("Purchase recorded!");
    } catch (err: any) {
      toast.error(err.message || "Failed to record purchase on backend");
    }
  };

  // // Update post purchase status after successful payment
  useEffect(() => {
    // Only run if payment was successful and we have a payingPostId
    const recordPurchase = async () => {
      if ((isPayETHSuccess || isPayTokenSuccess) && payingPostId && address && selectedPost) {
        // Call buy-post API with required params
        console.log("call buy with", selectedPost.user?.id, payingPostId, selectedPost.id, selectedPost.price)
        await callBuyPostApi({
          userId: selectedPost.user?.id,
          postId: payingPostId,
          amount: selectedPost.price,
          isBasePay: isPayETHSuccess, // true if ETH, false if token
        });

        setPosts(prevPosts =>
          prevPosts.map(post =>
            post.id === payingPostId
              ? { ...post, isPurchased: true, purchaseDate: new Date().toISOString() }
              : post
          )
        );
        setPayingPostId(null);
        setPaymentModalOpen(false);
        setSelectedPost(null);
      }
    };
    recordPurchase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPayETHSuccess, isPayTokenSuccess, payingPostId, address, selectedPost]);

  // Check allowance for ERC20 tokens when payment modal opens or token changes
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
        // Use the converted price for allowance check
        const priceInToken = getTokenPrice(Number(selectedPost.price), token.symbol)
        const amount = BigInt(Math.floor(Number(priceInToken) * Math.pow(10, token.decimals)))
        setAllowance(BigInt(Number(getAllowance)))
        setApprovalCheckedToken(selectedToken.address)
        setNeedsApproval(Number(getAllowance) < amount)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentModalOpen, selectedToken, selectedPost, address, payTokenContractAddress])

  // Open payment modal
  const handlePurchaseClick = (post: Post) => {
    if (!isConnected || !address) {
      toast("Please sign in and connect your wallet to purchase.")
      return
    }
    
    // Handle free content (price = 0) - no payment required
    if (post.price === 0) {
      setPayingPostId(post.id)
      setSelectedPost(post)
      
      // Simulate free purchase by calling the API directly
      callBuyPostApi({
        userId: post.user?.id,
        postId: post.id,
        amount: 0,
        isBasePay: true, // Free content uses base payment
      }).then(() => {
        // Update local state to mark as purchased
        setPosts(prevPosts =>
          prevPosts.map(p =>
            p.id === post.id
              ? { ...p, isPurchased: true, purchaseDate: new Date().toISOString() }
              : p
          )
        )
        setPayingPostId(null)
        setSelectedPost(null)
        toast.success("Free content unlocked!")
      }).catch((err) => {
        console.error("Failed to unlock free content:", err)
        toast.error("Failed to unlock free content")
        setPayingPostId(null)
        setSelectedPost(null)
      })
      return
    }
    
    setSelectedPost(post)
    setPaymentModalOpen(true)
    setSelectedToken(SUPPORTED_TOKENS[0])
  }

  // Handle approval for ERC20 tokens
  const handleApprove = async () => {
    if (!selectedToken || !selectedToken.address || !address || !payTokenContractAddress || !selectedPost) {
      toast.error("Missing information for approval.")
      return
    }
    try {
      const token = SUPPORTED_TOKENS.find(t => t.address === selectedToken.address)
      if (!token) throw new Error("Unsupported token")
      // Use the converted price for approval
      const priceInToken = getTokenPrice(Number(selectedPost.price), token.symbol)
      const amount = BigInt(Math.floor(Number(priceInToken) * Math.pow(10, token.decimals)))
      await approve(selectedToken.address, amount)
      setNeedsApproval(false)
      setAllowance(amount)
    } catch (err) {
      toast.error("Approval failed. Please try again.")
      setNeedsApproval(true)
    }
  }

  // Handle payment with selected method
  const handlePayment = async (post: Post, tokenAddress: string | null, tokenSymbol: string) => {
    if (!isConnected || !address) {
      toast("Please connect your wallet to purchase.")
      return
    }

    setPayingPostId(post.id)

    try {
      if (!tokenAddress) {
        if (!post.creatorAddress) {
          toast.error("Missing creator address for this post.")
          setPayingPostId(null)
          return
        }
        const value = BigInt(Math.floor(Number(post.price) * 1e18))
        await payETH(post.creatorAddress, post.id, value)
      } else {
        const token = SUPPORTED_TOKENS.find(t => t.address === tokenAddress)
        if (!token) throw new Error('Unsupported token')
        // Use the converted price for payment
        const priceInToken = getTokenPrice(Number(post.price), token.symbol)
        const amount = BigInt(Math.floor(Number(priceInToken) * Math.pow(10, token.decimals)))
        if (needsApproval) {
          toast.error("Please approve the token before paying.")
          setPayingPostId(null)
          return
        }
        await payToken(post.user.address, post.id, amount, tokenAddress)
      }

      toast.success(`Payment initiated with ${tokenSymbol}!`)
      // NOTE: buy-post API is now called in the useEffect after payment is successful
    } catch (err) {
      console.error("Payment failed:", err)
      setPayingPostId(null)
    }
  }

  // --- Like/Unlike API integration ---
  const handleLike = async (postId: string, isCurrentlyLiked: boolean, userId: string) => {
    if (!isConnected || !address) {
      toast("Please connect your wallet to like posts.")
      return
    }
    
    // Use the same wallet address source as fetchPosts for consistency
    const likeUserId = user?.wallet?.address || address; // Prioritize Privy wallet address
    console.log("handleLike called:", { 
      postId, 
      isCurrentlyLiked, 
      userId, 
      likeUserId,
      privyAddress: user?.wallet?.address,
      wagmiAddress: address
    })
    
    // Check if we're already processing this post to prevent double-clicks
    if (likingPostId === postId) {
      console.log("Already processing like for this post, ignoring...")
      return
    }
    
    setLikingPostId(postId)
    try {
      const action = isCurrentlyLiked ? "unlike" : "like"
      console.log("Sending action:", action)
      
      const res = await fetch("/api/handle-like", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          postId,
          userId: likeUserId, // Use wallet address as user ID
          action,
        }),
      })
      const data = await res.json()
      console.log("API response:", JSON.stringify(data, null, 2))
      
      if (!res.ok || !data.success) {
        // If the action failed because of state mismatch, refresh the posts to sync state
        if (data.error && (data.error.includes("already liked") || data.error.includes("haven't liked"))) {
          console.log("State mismatch detected, refreshing posts to sync...")
          toast("Syncing like status...")
          
          // Instead of clearing all posts, just refresh to get the correct state
          try {
            await fetchPosts(1) // Refresh posts to get correct state
            toast.success("Like status synced!")
          } catch (refreshError) {
            console.error('Error refreshing posts:', refreshError)
            toast.error('Failed to refresh posts')
          }
          return
        }
        throw new Error(data.error || "Failed to update like")
      }
      
      // Update the post in state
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
      
      // Log the state update for debugging
      console.log(`Updated post ${postId} state:`, {
        action,
        isCurrentlyLiked,
        newIsLiked: !isCurrentlyLiked,
        newLikeCount: isCurrentlyLiked
          ? Math.max(0, (posts.find(p => p.id === postId)?.likeCount || 0) - 1)
          : (posts.find(p => p.id === postId)?.likeCount || 0) + 1
      })
    } catch (err: any) {
      console.error('Error in handleLike:', err)
      toast.error(err.message || "Failed to update like")
    } finally {
      setLikingPostId(null)
    }
  }

  // --- Create Post API integration with Privy logout on user-not-found error ---
  const createPost = async (postData: {
    userId: string,
    ipfs: string,
    description: string,
    price: number,
    creatorAddress?: string,
  }) => {
    try {
      const res = await fetch("/api/create-post", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(postData),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        // Check for the specific error message
        if (
          data?.error &&
          data.error.includes("User not found in database")
        ) {
          // Disconnect Privy and route to sign-in
          if (logout) {
            await logout();
          }
          router.push("/sign-in");
          return;
        }
        throw new Error(data.error || "Failed to create post");
      }
      // Optionally: toast.success("Post created!");
      return data;
    } catch (err: any) {
      // If error is not the user-not-found, show toast
      if (
        err?.message &&
        err.message.includes("User not found in database. Please sign out and sign in again.")
      ) {
        if (logout) {
          await logout();
        }
        router.push("/sign-in");
        return;
      }
      toast.error(err.message || "Failed to create post");
    }
  };

  // Helper for blurry effect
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

  const isProcessing = isPayETHLoading || isPayTokenLoading || isApproveLoading || !!payingPostId

  // Handler for opening media modal
  const handleMediaClick = (url: string) => {
    setMediaModalUrl(url)
    setMediaModalIsVideo(isVideoUrl(url))
    setMediaModalOpen(true)
  }

  // Handler for closing media modal
  const handleCloseMediaModal = () => {
    setMediaModalOpen(false)
    setMediaModalUrl(null)
    setMediaModalIsVideo(false)
  }

  // Component for individual post with payment status checking
  const PostItem = ({ post }: { post: Post }) => {
    const { isPaidByContract, isLoading: isPaymentStatusLoading } = usePostPaymentStatus(address, post.id);
    
    // Determine if the user has paid for this post
    // Priority: contract data > local state > API data > free content (price = 0)
    const isPaid = isPaidByContract || post.isPurchased || post.hasBought || post.price === 0;
    const isVideo = isVideoUrl(post.ipfs)
    const mediaUrl = post.ipfs || "/placeholder.svg"

    return (
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden hover:border-purple-400/50 transition-all duration-300 shadow-2xl hover:shadow-purple-500/20">
        {/* Post Header */}
        <div className="p-4 border-b border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-lg overflow-hidden">
            {post.user?.profileImage ? (
              <img 
                src={post.user.profileImage} 
                alt="Profile" 
                className="w-full h-full object-cover"
                onError={(e) => {
                  // Fallback to initials if image fails to load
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

        {/* Post Content */}
        <div className="relative">
          {/* Show loading state while checking payment status */}
          {isPaymentStatusLoading && address && (
            <div className="absolute inset-0 bg-black/20 flex items-center justify-center z-10">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
            </div>
          )}

          {/* Show real image or video if purchased, else blurry */}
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
                    console.log('Video load error for post:', post.id, mediaUrl);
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
                    console.log('Image load error for post:', post.id, mediaUrl);
                    e.currentTarget.style.display = 'none';
                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                  }}
                />
              )}
              {/* Fallback for missing content */}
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
                  {/* Blurry video thumbnail fallback */}
                  <div className="flex flex-col items-center">
                    <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center mb-2">
                      <svg width="40" height="40" fill="none" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="12" fill="#a78bfa" fillOpacity="0.2"/>
                        <polygon points="10,8 16,12 10,16" fill="#a78bfa" />
                      </svg>
                    </div>
                    <span className="text-purple-200 text-lg">Video</span>
                  </div>
                  {/* Optional: overlay for effect */}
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
                      console.log('Image load error for post:', post.id, mediaUrl);
                      e.currentTarget.style.display = 'none';
                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                    }}
                  />
                  {/* Fallback for missing content */}
                  <div className="hidden w-full h-64 sm:h-72 md:h-80 bg-gray-800 flex items-center justify-center text-gray-400">
                    <div className="text-center">
                      <div className="text-4xl mb-2">📁</div>
                      <p>Content not available</p>
                      <p className="text-sm">This content may have been removed</p>
                    </div>
                  </div>
                  {/* Optional: a glassy overlay for extra effect */}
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

          {/* Blur overlay for unpurchased content */}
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
                  {payingPostId === post.id ? "Processing..." : post.price === 0 ? "Free Content" : `Buy for ${post.price} ETH`}
                </button>
              </div>
            </div>
          )}

          {/* Purchased indicator */}
          {isPaid && (
            <div className="absolute top-4 right-4 bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-2 rounded-full text-sm font-bold shadow-lg">
              ✓ Owned
            </div>
          )}
        </div>

        {/* Post Caption */}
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
                  console.log(`HeartIcon for post ${post.id}:`, {
                    isLiked: post.isLiked,
                    likeCount: post.likeCount,
                    filled: !!post.isLiked
                  })
                  // Pass consistent wallet address (same as fetchPosts)
                  const likeUserId = user?.wallet?.address || address || '';
                  await handleLike(post.id, post.isLiked, likeUserId)
                } catch (error) {
                  console.error('Error in like button click:', error)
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-500/30 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-violet-500/30 rounded-full blur-3xl animate-pulse delay-1000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-pink-500/20 rounded-full blur-3xl animate-pulse delay-500"></div>
      </div>

      {/* Header */}
      {/* <Header /> */}

      {/* Posts Feed */}
      <main className="relative max-w-md md:max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto px-2 sm:px-4 py-8">
        {/* Page Header */}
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

        {/* Load More (button fallback for non-infinite scroll) */}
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

      {/* Payment Modal */}
      {selectedPost && paymentModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white">Choose Payment Method</h3>
              <button
                onClick={() => {
                  if (!isProcessing) {
                    setPaymentModalOpen(false)
                    setSelectedPost(null)
                  }
                }}
                className="text-gray-400 hover:text-white transition-colors text-xl font-bold"
                disabled={isProcessing}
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

            {/* Approval and Payment Buttons */}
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
                      disabled={isProcessing || isApproveLoading}
                    >
                      {isApproveLoading ? `Approving ${selectedToken.symbol}...` : `Approve ${selectedToken.symbol}`}
                    </button>
                  </div>
                ) : (
                  <div className="text-green-300 text-sm text-center mb-2 font-bold">
                    {/* Allowance sufficient for payment. */}
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => {
                  if (!isProcessing) {
                    setPaymentModalOpen(false)
                    setSelectedPost(null)
                  }
                }}
                className="flex-1 bg-white/10 hover:bg-white/20 border border-white/20 text-gray-300 hover:text-white px-6 py-4 rounded-xl font-bold transition-all transform hover:scale-105"
                disabled={isProcessing}
              >
                Cancel
              </button>
              <button
                onClick={() => handlePayment(selectedPost, selectedToken.address, selectedToken.symbol)}
                className="flex-1 bg-gradient-to-r from-purple-600 via-violet-600 to-purple-700 hover:from-purple-700 hover:via-violet-700 hover:to-purple-800 px-6 py-4 rounded-xl font-bold transition-all transform hover:scale-105 shadow-lg"
                disabled={isProcessing}
              >
                {isProcessing
                  ? 'Processing...'
                  : `Pay with ${selectedToken.symbol}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Media Modal for viewing image or video */}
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
  )
}