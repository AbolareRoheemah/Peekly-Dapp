# Peekly DApp - Vercel Deployment Guide

## 🚀 Quick Deployment Steps

### 1. Prerequisites
- GitHub repository with your code
- Vercel account (free tier available)
- Database (PostgreSQL) - recommend Neon, Supabase, or PlanetScale
- Privy account for authentication
- Pinata account for IPFS storage

### 2. Environment Variables Required

#### Database
```
DATABASE_URL=postgresql://username:password@host:port/database
```

#### Privy Authentication
```
NEXT_PUBLIC_PRIVY_APP_ID=your_privy_app_id
NEXT_PUBLIC_CLIENT_ID=your_privy_client_id
```

#### Pinata IPFS
```
PINATA_API_KEY=your_pinata_api_key
PINATA_SECRET_KEY=your_pinata_secret_key
```

#### Smart Contract (Optional)
```
NEXT_PUBLIC_CONTRACT_ADDRESS=your_contract_address
NEXT_PUBLIC_USDC_TOKEN_ADDRESS=usdc_token_address
```

### 3. Deployment Steps

1. **Connect to Vercel**
   - Go to [vercel.com](https://vercel.com)
   - Sign in with GitHub
   - Click "New Project"
   - Import your GitHub repository

2. **Configure Project**
   - Framework: Next.js (auto-detected)
   - Root Directory: `peekly-dapp-frontend`
   - Build Command: `npm run build`
   - Output Directory: `.next`

3. **Set Environment Variables**
   - In Vercel dashboard, go to Settings > Environment Variables
   - Add all required environment variables
   - Make sure to set them for Production, Preview, and Development

4. **Deploy**
   - Click "Deploy"
   - Wait for build to complete
   - Your app will be live at `https://your-app-name.vercel.app`

### 4. Post-Deployment

1. **Database Setup**
   - Run Prisma migrations on your production database
   - Ensure database is accessible from Vercel

2. **Test Functionality**
   - Test wallet connection
   - Test post creation
   - Test payment functionality

### 5. Custom Domain (Optional)
- Go to Vercel dashboard > Settings > Domains
- Add your custom domain
- Update DNS records as instructed

## 🔧 Troubleshooting

### Common Issues
1. **Build Failures**: Check environment variables are set
2. **Database Connection**: Verify DATABASE_URL is correct
3. **Authentication**: Ensure Privy credentials are valid
4. **IPFS Upload**: Check Pinata API keys

### Support
- Check Vercel logs in dashboard
- Review build logs for errors
- Test locally with production environment variables
