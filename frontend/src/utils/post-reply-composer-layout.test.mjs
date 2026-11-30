import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const readSource = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("composer fica abaixo do overlay de criar post no mobile e desktop", () => {
  const composer = readSource(
    "../app/app/community/[slug]/post/[id]/components/reply-composer.tsx",
  );
  const modal = readSource("../app/app/community/[slug]/post/new/views/create-community-post.tsx");
  const composerLayer = Number(composer.match(/fixed inset-x-0 bottom-0 z-\[(\d+)\]/)?.[1]);
  const modalLayer = Number(modal.match(/fixed inset-0 z-\[(\d+)\]/)?.[1]);
  assert.ok(composerLayer > 50, "composer permanece acima da navegacao");
  assert.ok(composerLayer < modalLayer, "overlay intercepta cliques antes do composer");
  assert.doesNotMatch(composer, /(?:sm|md|lg):z-/);
});

test("composer principal de comentarios permanece fixo no rodape mobile", () => {
  const composerSource = readSource(
    "../app/app/community/[slug]/post/[id]/components/reply-composer.tsx",
  );

  assert.match(composerSource, /"fixed inset-x-0 bottom-0 z-\[60\]/);
  assert.match(
    composerSource,
    /if \(!isInline && shouldUseKeyboardSafeArea\) {\s*style\.bottom = `\$\{keyboardOffset\}px`;\s*}/s,
  );
  assert.doesNotMatch(
    composerSource,
    /env\(keyboard-inset-height/u,
    "o offset nativo do teclado nao pode mover a barra quando o teclado ja fechou",
  );
});

test("detalhe e arvore reservam espaco inferior para o composer fixo", () => {
  const detailSource = readSource("../app/app/community/[slug]/post/[id]/views/post-detail.tsx");
  const threadSource = readSource("../app/app/community/[slug]/post/[id]/views/reply-thread.tsx");

  assert.match(
    detailSource,
    /pb-\[calc\(104px_\+_var\(--lectum-safe-area-bottom\)\)\] sm:px-0 sm:pb-6/,
  );
  assert.match(threadSource, /pb-36 sm:px-0 sm:pb-6/);
});

test("erro de upload de midia em resposta nao acusa conexao do usuario", () => {
  const supportSource = readSource(
    "../app/app/community/[slug]/post/[id]/modules/reply-support.ts",
  );

  assert.match(
    supportSource,
    /REPLY_MEDIA_UPLOAD_ERROR_MESSAGE\s*=\n\s*"Não foi possível enviar a mídia agora\. Tente novamente em instantes\.";/u,
  );
  assert.doesNotMatch(
    supportSource,
    /REPLY_MEDIA_UPLOAD_ERROR_MESSAGE\s*=\n\s*"[^"]*conex/u,
    "o erro generico de upload de midia nao deve atribuir a falha a internet do usuario",
  );
});

test("topo do detalhe mantem link da comunidade sem botao de seguir", () => {
  const postContentSource = readSource(
    "../app/app/community/[slug]/post/[id]/components/post-content.tsx",
  );

  assert.match(postContentSource, /OriginalPostCommunityLink\s+community=\{post.community\}/);
  const communityLinkSource = readSource(
    "../components/community/original-post-community-link.tsx",
  );
  assert.match(communityLinkSource, /min-w-0 shrink-0/);
  assert.match(communityLinkSource, /max-w-\[min\(48%,calc\(100%-124px\)\)\]/);
  assert.doesNotMatch(postContentSource, /CommunityFollowToggle|CommunityFollowButton/);
  assert.match(communityLinkSource, /href=\{`\/comunidades\/\$\{community.slug\}`\}/);
  assert.doesNotMatch(postContentSource, /className="block min-w-0 flex-1 cursor-pointer truncate/);
  assert.doesNotMatch(postContentSource, /flex-wrap items-center gap-x-1 gap-y-2/);
});

test("modal de criar post nao estica descricao sem midia", () => {
  const createPostSource = readSource(
    "../app/app/community/[slug]/post/new/views/create-community-post.tsx",
  );

  assert.match(
    createPostSource,
    /className=\{cn\(field\.className, !hasSelectedMedia && "h-auto min-h-0 flex-none"\)\}/,
  );
  assert.match(
    createPostSource,
    /!hasSelectedMedia && "h-auto min-h-28 max-h-none flex-none overflow-visible"/,
  );
  assert.match(
    createPostSource,
    /data-create-post-editor-scroll=\{hasSelectedMedia \? "media" : "content"\}/,
  );
  assert.match(createPostSource, /hasSelectedMedia \? "min-h-full flex-none" : "flex-none"/);
  assert.match(createPostSource, /<footer className="relative shrink-0/);
  assert.doesNotMatch(
    createPostSource,
    /data-create-post-editor-scroll=\{hasSelectedMedia \? "media" : "locked"\}/,
  );
  assert.doesNotMatch(createPostSource, /<footer className="absolute inset-x-0 bottom-0/);
});

test("single-line text and placeholder share the media button vertical center", () => {
  const form = readSource("../app/app/community/[slug]/post/[id]/use-form.tsx");
  const composer = readSource(
    "../app/app/community/[slug]/post/[id]/components/reply-composer.tsx",
  );
  assert.match(form, /min-h-\[44px\].*py-3 text-\[16px\] leading-5/);
  assert.match(form, /md:pointer-fine:text-sm/);
  assert.match(form, /autoGrow: true/);
  assert.match(form, /max-h-\[160px\]/);
  assert.match(composer, /top-1\/2 left-1 z-10 -translate-y-1\/2/);
});
test("reply context uses Respondendo a for both target variants", () => {
  const source = readSource("../app/app/community/[slug]/post/[id]/components/reply-composer.tsx");
  assert.match(source, /Respondendo a \$\{replyTarget\.name\}/);
  assert.match(source, /Respondendo a \$\{replyToName\}/);
  assert.ok(source.includes("Respondendo ao post"));
  assert.doesNotMatch(source, /Respondendo \$\{/);
});

test("reply editing reuses the inline composer and preserves undo", () => {
  const modal = readSource("../components/community/reply-edit-modal.tsx");
  const media = readSource("../components/community/reply-media-attachment-control.tsx");
  assert.match(modal, /data-reply-edit-composer="true"/);
  assert.match(modal, /variant="composer"/);
  assert.doesNotMatch(modal, /variant="editor"/);
  assert.match(modal, /canShowMediaControls && !hasEffectiveMedia && "pl-12"/);
  assert.match(modal, /canShowMediaControls && removeMedia && !selectedMedia/);
  assert.match(modal, /setRemoveMedia\(false\);\s+focusEditor\(\);/);
  assert.match(
    media,
    /if \(selectedMedia\) \{\s+onRemoveSelected\(\);\s+\} else \{\s+onRemoveCurrent\?\.\(\);/,
  );
});
