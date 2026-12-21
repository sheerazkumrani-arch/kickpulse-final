# KickPulse Social Studio — Meta setup (Preview only)

This ZIP contains a real server-side Meta publishing endpoint. It is **not activated** until you authorize your accounts and configure environment variables in Vercel. No passwords/tokens belong in GitHub.

1. Deploy to the existing `social-studio-preview` branch. Do not merge into main.
2. In Vercel Project Settings → Environment Variables, configure `KP_SOCIAL_ADMIN_KEY` (random secret at least 24 characters) and the Meta Page ID/token pairs `KP_FB_EN_PAGE_ID`, `KP_FB_EN_TOKEN`, `KP_FB_FR_PAGE_ID`, `KP_FB_FR_TOKEN`, `KP_FB_ES_PAGE_ID`, `KP_FB_ES_TOKEN`. For Instagram use `KP_IG_ACCOUNT_ID`, `KP_IG_TOKEN` (one account) or language-specific `KP_IG_EN_ACCOUNT_ID`/`KP_IG_EN_TOKEN`, etc. Only set keys for accounts you own. Configure in Preview scope first.
3. Obtain approved permissions and access tokens through your own Meta developer application and authorization flow. Typical Facebook Page publishing permission: `pages_manage_posts`, plus Page access; Instagram Content Publishing requires an eligible Professional account, supported login configuration, `instagram_content_publish` and related permissions. Verify current Meta documentation and API version. This ZIP does not implement Meta OAuth token acquisition or refresh.
4. In `/social-studio/`, choose an article, check preview, select channels, enter your private admin key, and click Publish. The backend verifies the article exists on the production domain before attempting Meta. **Preview-only unpublished articles cannot be published using this endpoint.**
5. Inspect response status and the post directly in Facebook/Instagram. No durable publishing history, idempotency store, account-connect UI or automatic publishing is included. Do not click twice on a successful post.

## Important limits
- `social-studio/` is `noindex`, but it is not access-restricted: the publish endpoint requires a strong secret; anyone can see article drafts. Use additional access controls for production.
- Instagram posts use public hero image + caption, not a clickable article link. No Instagram Stories/Reels or image overlays are implemented.
- Meta accounts must be connected via tokens; the system cannot post without them. Meta approval and authorization cannot be completed by the code package alone.
- Static homepage cards cannot reliably show real published status without persistent server-side logs; they continue to show 'not connected'.
- Existing article rendering, canonical/hreflang, sitemap and redirects are unchanged by this patch. Run a full build and SEO regression check on the complete repository before merging.
- A Facebook success response is not proof of feed visibility; check the returned post ID in the target Page.
