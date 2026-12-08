import { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { isCosmeticEquipped, isCosmeticOwned } from '../game/economy';
import {
  getShopItem,
  getShopSkinsByCategory,
  getSkinsByCategory,
  type ShopCatalogItem,
  type SkinCategoryId,
} from '../game/shopCatalog';
import type { PlayerSaveDataV2 } from '../game/types';
import { CoinBadge } from './CoinBadge';
import { SkinCatalogBrowser } from './CustomizationHub';

export const SHOP_SKIN_CATEGORIES: {
  id: SkinCategoryId;
  label: string;
  stageTitle: string;
}[] = [
  {
    id: 'normal',
    label: 'Normal',
    stageTitle: 'Normal Skins',
  },
  {
    id: 'epic',
    label: 'Epic',
    stageTitle: 'Epic Skins',
  },
  {
    id: 'premium',
    label: 'Premium',
    stageTitle: 'Premium Skins',
  },
  {
    id: 'legendary',
    label: 'Legendary',
    stageTitle: 'Legendary Skins',
  },
];

export interface ShopFeedbackMessage {
  type: 'success' | 'error';
  text: string;
}

interface ShopScreenProps {
  saveData: PlayerSaveDataV2;
  category: SkinCategoryId;
  focusRow: number; // 0 = category tabs, 1 = carousel, 2 = Buy/Equip & Back footer
  focusCol: 0 | 1;
  previewingSkinId: string | null;
  feedback: ShopFeedbackMessage | null;
  isFullscreen: boolean;
  onCategoryChange: (cat: SkinCategoryId) => void;
  onFocusChange: (row: number, col?: 0 | 1) => void;
  onPreviewItem: (item: ShopCatalogItem) => void;
  onBuyItem: (item: ShopCatalogItem) => void;
  onEquipItem: (item: ShopCatalogItem) => void;
  onBack: () => void;
}

export function ShopScreen({
  saveData,
  category,
  focusRow,
  focusCol,
  previewingSkinId,
  feedback,
  isFullscreen,
  onCategoryChange,
  onFocusChange,
  onPreviewItem,
  onBuyItem,
  onEquipItem,
  onBack,
}: ShopScreenProps) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const categorySkins = getSkinsByCategory(category);
  const categoryItems = getShopSkinsByCategory(category);

  // Resolve centered carousel index from previewingSkinId -> equipped in category -> 0
  const resolvedIndex = (() => {
    if (categorySkins.length === 0) return 0;
    if (previewingSkinId) {
      const matchIdx = categorySkins.findIndex((s) => s.id === previewingSkinId);
      if (matchIdx >= 0) return matchIdx;
    }
    const equippedIdx = categorySkins.findIndex((s) =>
      isCosmeticEquipped(saveData, 'skins', s.id),
    );
    return equippedIdx >= 0 ? equippedIdx : 0;
  })();

  // Auto-scroll focused keyboard control smoothly into view without visible scrollbars
  useEffect(() => {
    const container = bodyRef.current;
    if (!container) return;
    if (focusRow === 0) {
      container.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = container.querySelector('[data-kb-focused="true"]');
    if (target instanceof HTMLElement) {
      target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [category, focusRow, focusCol]);

  const toShopCatalogItem = (skinId: string): ShopCatalogItem | undefined => {
    return (
      categoryItems.find((it) => it.id === skinId) ??
      getShopItem('skins', skinId)
    );
  };

  const handleSetIndex = (idx: number) => {
    const len = categorySkins.length;
    if (len === 0) return;
    const safeIdx = ((idx % len) + len) % len;
    const skin = categorySkins[safeIdx];
    if (!skin) return;
    const item = toShopCatalogItem(skin.id);
    if (item) {
      onPreviewItem(item);
    }
  };

  const handleStep = (delta: number) => {
    handleSetIndex(resolvedIndex + delta);
  };

  const handlePrimaryAction = (skinId: string) => {
    const item = toShopCatalogItem(skinId);
    if (!item) return;
    const owned = isCosmeticOwned(saveData, 'skins', item.id);
    if (owned) {
      onEquipItem(item);
    } else {
      onBuyItem(item);
    }
  };

  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-3 sm:px-6 py-4 pointer-events-none">
      <div
        data-testid="shop-screen"
        data-shop-category={category}
        className="pointer-events-auto flex w-full max-w-5xl flex-col rounded-2xl border border-white/15 bg-[#070A12]/90 px-4 sm:px-7 py-3.5 sm:py-4 shadow-xl max-h-[94dvh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-heading"
      >
        {/* Top Bar: Back + Title (SHOP) + Coin Balance */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <button
            type="button"
            data-testid="shop-top-back-button"
            onClick={(e) => {
              e.currentTarget.blur();
              onBack();
            }}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-200 transition-colors hover:bg-white/14 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>

          <h2
            id="shop-heading"
            className="text-base sm:text-xl font-bold tracking-[0.18em] uppercase text-white pl-[0.18em]"
          >
            SHOP
          </h2>

          <CoinBadge
            balance={saveData.walletBalance}
            size="sm"
            testId="shop-wallet-balance"
          />
        </div>

        {/* Optional Purchase / Equip Feedback Banner */}
        {feedback && (
          <div
            data-testid="shop-feedback"
            data-feedback-type={feedback.type}
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
              feedback.type === 'error'
                ? 'border-rose-400/50 bg-rose-500/12 text-rose-200'
                : 'border-amber-400/40 bg-amber-500/12 text-amber-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Restored Older Customizations Skins UI */}
        <div
          ref={bodyRef}
          data-testid="shop-scroll-body"
          className="mt-3 flex-1 overflow-y-auto pr-0.5"
        >
          <SkinCatalogBrowser
            skinCategory={category}
            skinCarouselIndex={resolvedIndex}
            focusRow={focusRow}
            focusCol={focusCol}
            isFullscreen={isFullscreen}
            saveData={saveData}
            actionLabelMode="buy"
            testIdPrefix="shop"
            onFocusChange={onFocusChange}
            onSelectCategory={onCategoryChange}
            onSetCarouselIndex={handleSetIndex}
            onStepCarousel={handleStep}
            onPrimaryAction={(skin) => handlePrimaryAction(skin.id)}
            onBack={onBack}
          />
        </div>

        <p className="mt-2.5 pt-2 border-t border-white/10 text-center font-mono text-[11px] tracking-[0.06em] text-neutral-500">
          ↑/↓ Scroll & Focus · ←/→ Browse · Enter Buy/Equip · Esc Back
        </p>
      </div>
    </main>
  );
}
