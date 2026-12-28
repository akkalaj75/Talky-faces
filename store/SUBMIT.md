# Publishing checklist

1. Test the build on all three sites (voice mode AND Read aloud). Fix anything broken first.
2. Pick the final name (check it is not a trademark; "Talky Faces" is a placeholder). If you change it, update manifest.json and the docs.
3. Put the website (website.zip) online (see DEPLOY.txt inside it). Use <your-site>/privacy.html as the privacy policy URL. Replace your-email@example.com first.
4. Register at https://chrome.google.com/webstore/devconsole : turn on 2-Step Verification, pay the one-time $5 fee.
5. Run `npm run package`, then upload store-package.zip in the dashboard ("Add new item").
6. Fill Store listing (store/LISTING.md), Privacy (single purpose, permission justifications, privacy policy URL, data disclosures), and add screenshots + promo tile.
7. Submit for review. Start with Unlisted visibility if you want to test with friends first.
8. After approval, flip visibility to Public.

Review risks: the extension injects into third-party AI sites (explain this clearly in the justifications), and AI-site names must only appear as "works with", never in the product name or icon.
