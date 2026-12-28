# Build first with `pnpm build`. This only packages the result.
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV DATA_DIR=/app/data

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs \
  && mkdir /app/data && chown nextjs:nodejs /app/data

COPY public ./public
COPY --chown=nextjs:nodejs .next/standalone ./
COPY --chown=nextjs:nodejs .next/static ./.next/static

USER nextjs

# Accounts, leads and payouts. Keep this volume and back it up.
VOLUME /app/data
EXPOSE 3000

CMD ["node", "server.js"]
