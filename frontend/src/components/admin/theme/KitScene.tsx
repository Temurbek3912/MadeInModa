'use client'
import type { Kit } from '@/lib/decor/types'
import { HeroScene } from '@/components/theme/decor/HeroDecor'
import { FooterScene } from '@/components/theme/decor/FooterDecor'
import { Garland } from '@/components/theme/decor/Garland'
import { LogoDecor } from '@/components/theme/decor/LogoAccessory'
import Logo from '@/components/ui/Logo'
import { ScaledScene } from './ScaledScene'

const sky = (kit: Kit): string => `linear-gradient(180deg, ${kit.sky[0]} 0%, ${kit.sky[1]} 100%)`

/** Миниатюра набора: первый экран сайта целиком (гирлянда, небо, диорама на «полу»). */
export function KitThumb({ kit, animated = false, dim = false }: { kit: Kit; animated?: boolean; dim?: boolean }) {
  return (
    <ScaledScene height={500} background={sky(kit)} className={dim ? 'grayscale opacity-60' : undefined}>
      <div className={animated ? undefined : 'da-still'} style={{ position: 'absolute', inset: 0 }}>
        <HeroScene kit={kit} preview />
      </div>
    </ScaledScene>
  )
}

const HEADER_H = 80
const HERO_H = 470
const FOOT_BAR = 64

/** Полный предпросмотр: шапка с гирляндой и убором на логотипе, первый экран, край подвала. */
export function KitFullPreview({ kit }: { kit: Kit }) {
  const total = HEADER_H + HERO_H + 160 + FOOT_BAR
  return (
    <ScaledScene height={total} background="#FAFAFA">
      <div style={{ position: 'absolute', left: 0, top: 0, right: 0, height: HEADER_H, background: '#FFFFFF', borderBottom: '1px solid #EDEDED' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 16, bottom: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {/* 06.11.2026: как в настоящей шапке — слово-картинка шириной 8.686em, убор в em от этого размера
              (на сайте 14px = 122×31px; здесь 20px — крупнее, чтобы читалось в уменьшенном превью, и всё ещё
              целиком выше гирлянды: шапка превью 80px, нижние 14px заняты ею) */}
          <span style={{ position: 'relative', display: 'block', fontSize: 20 }}>
            <Logo variant="wordmark" background="light" style={{ width: '8.686em' }} />
            {kit.logo && <LogoDecor kind={kit.logo} />}
          </span>
        </div>
        {kit.garland && <Garland kind={kit.garland} />}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: HEADER_H, height: HERO_H, background: sky(kit) }}>
        <HeroScene kit={kit} preview />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: HEADER_H + HERO_H }}>
        <FooterScene kit={kit} preview />
        <div style={{ height: FOOT_BAR, background: '#0A0A0A' }} />
      </div>
    </ScaledScene>
  )
}
