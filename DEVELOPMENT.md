# Development Guide - AI Art Minimal

## Getting Started

### Prerequisites
- Node.js 18 or higher
- npm or yarn package manager
- OpenAI API key

### Setup
1. Clone the repository
2. Install dependencies: `npm install`
3. Copy environment file: `cp .env.local.example .env.local`
4. Add your OpenAI API key to `.env.local`
5. Start development server: `npm run dev`

## Available Scripts

- `npm run dev` - Start development server (kills existing processes)
- `npm run dev:guided` - Guided startup with dependency checking
- `npm run dev:clean` - Clean startup without hostname binding
- `npm run kill:port` - Kill any existing server on port 3000
- `npm run kill:all` - Kill processes on ports 3000 and 3001
- `npm run reset` - Kill all processes and clear Next.js cache
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

## Project Structure

### Pages (App Router)
- `/` - Main gallery with series grouping
- `/generate/[id]` - AI variation generator
- `/editor/[id]` - Basic image editor
- `/series` - Series management
- `/image/[id]` - Image detail view

### Components
- `components/shared/` - Header and Sidebar components
- `components/Gallery.tsx` - Main gallery grid
- `components/ui/` - Reusable UI components

### API Routes
- `/api/images` - CRUD operations for images
- `/api/upload` - File upload handling
- `/api/generate` - OpenAI integration
- `/api/series` - Series management
- `/api/media/[...slug]` - Image serving

### Core Libraries
- `lib/types.ts` - TypeScript definitions
- `lib/dalle.ts` - OpenAI DALL-E integration
- `lib/manifest.ts` - JSON data persistence
- `lib/media.ts` - Image serving utilities

## Development Workflow

### Adding New Features
1. Create feature branch from main
2. Implement changes with proper TypeScript types
3. Test functionality manually
4. Update documentation if needed
5. Submit pull request

### Code Standards
- Use TypeScript strict mode
- Follow ESLint configuration
- Write descriptive commit messages
- Include proper error handling
- Use semantic HTML elements

### Testing
- Manual testing for UI workflows
- Unit tests for utility functions
- API route testing
- Cross-browser compatibility

## Environment Configuration

### Required Variables
```bash
OPENAI_API_KEY=sk-your-key-here
UPLOAD_DIR=public/uploads
MAX_SIZE_MB=8
MAX_DIM=2048
```

### Optional Variables
```bash
NODE_ENV=development
PORT=3000
```

## Common Tasks

### Adding a New Page
1. Create directory in `app/`
2. Add `page.tsx` with proper metadata
3. Implement component with TypeScript
4. Add navigation links if needed
5. Test routing and functionality

### Adding API Route
1. Create route file in `app/api/`
2. Implement handler with proper types
3. Add error handling
4. Test with API client
5. Update documentation

### Styling Guidelines
- Use Tailwind CSS classes
- Follow design system colors
- Maintain responsive design
- Use Material Symbols for icons
- Implement dark mode support

## Troubleshooting

### Common Issues

**Port Already in Use (EADDRINUSE)**
- Run `npm run kill:port` to kill existing processes
- Or use `npm run reset` for a complete cleanup
- Check if another Next.js app is running: `lsof -ti:3000`

**Build Errors**
- Check TypeScript types
- Verify import paths
- Ensure all dependencies installed
- Run `npm run reset` to clear cache

**API Errors**
- Verify environment variables
- Check OpenAI API key validity
- Review error logs in console

**Image Upload Issues**
- Check file size limits
- Verify supported formats
- Ensure upload directory exists

**Styling Problems**
- Verify Tailwind classes
- Check CSS import order
- Ensure proper responsive classes

**Server Won't Start**
- Try `npm run dev:guided` for guided startup
- Check Node.js version (requires 18+)
- Run `npm install` to ensure dependencies are installed

### Debug Mode
- Use browser dev tools
- Check network tab for API calls
- Review console for errors
- Use React DevTools for component state

## Performance Optimization

### Image Handling
- Generate thumbnails for large images
- Use appropriate image formats
- Implement lazy loading
- Optimize file sizes

### Bundle Size
- Use dynamic imports for large components
- Tree-shake unused code
- Optimize dependencies
- Monitor bundle analyzer

### Caching
- Cache static assets
- Implement proper headers
- Use CDN for images
- Optimize API responses

## Deployment

### Production Build
```bash
npm run build
npm run start
```

### Environment Setup
- Set production environment variables
- Configure proper file permissions
- Set up monitoring and logging
- Test all functionality

### Security Considerations
- Validate all inputs
- Sanitize file uploads
- Protect API keys
- Use HTTPS in production

## Contributing

### Pull Request Process
1. Fork repository
2. Create feature branch
3. Make changes with tests
4. Update documentation
5. Submit pull request

### Code Review Checklist
- [ ] TypeScript types correct
- [ ] Error handling implemented
- [ ] Tests pass
- [ ] Documentation updated
- [ ] Performance considered
- [ ] Security reviewed

## Resources

### Documentation
- [Next.js Documentation](https://nextjs.org/docs)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [OpenAI API](https://platform.openai.com/docs)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)

### Tools
- VS Code with TypeScript extension
- React DevTools browser extension
- Tailwind CSS IntelliSense
- ESLint and Prettier extensions