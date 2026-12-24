# Fitrak Design System — MOMENTUM 2.0 (电光绿亮场)

## 1. Visual Identity & Atmosphere
- **Theme**: Light mode, clean morning athletic data dashboard ("MOMENTUM").
- **Mood**: Crisp, motivating, high-clarity, zero-bloat fitness tracking.
- **Target Device**: Mobile-first (`390px` viewport), responsive up to `820px` desktop container.

## 2. Color Palette
- **Canvas Background (`--bg`)**: `#F4F6F1` (warm-tinted off-white)
- **Card Surface (`--surface`)**: `#FFFFFF` (pure crisp white)
- **Input / Field Surface (`--field`)**: `#F7F9F3`
- **Border / Divider (`--line`)**: `#E6E9E0`
- **Primary Accent (`--accent`)**: `#1FBF5F` (Electric Momentum Green)
- **Accent Deep (`--accent-deep`)**: `#16A64E`
- **Accent Soft (`--accent-soft`)**: `#E6F7EC`
- **Accent Ink (`--accent-ink`)**: `#04170C`
- **Primary Text (`--text`)**: `#0F1310`
- **Muted Text (`--muted`)**: `#6B7367`
- **Faint Text (`--faint`)**: `#98A193`
- **Danger (`--danger`)**: `#D64545` (soft `#FBECEC`)
- **Toast Dark (`--toast-bg`)**: `#0F2E1C` with `#E9FCEF` text

## 3. Typography
- **Font Family**: `Plus Jakarta Sans`, `Inter`, system sans-serif (`PingFang SC`, `Microsoft YaHei` for Chinese).
- **Numeric Style**: `tabular-nums` for all weights, reps, volumes, streaks, and dates.
- **Scale**:
  - Hero Day Title: `24px–26px`, Bold (`800`), tight tracking (`-0.5px`)
  - Page Header `h1`: `22px`, Bold (`800`)
  - Section Title `h3`: `16px`, Bold (`700–800`)
  - Stat Value: `20px–22px`, ExtraBold (`800`), `tabular-nums`
  - Body / Exercise Name: `15px`, SemiBold (`600–700`)
  - Meta / Label: `12px–13px`, Medium (`500–600`), muted `#6B7367`

## 4. Shape, Elevation & Spacing
- **Card Radius**: `14px` (`ROUND_TWELVE` token)
- **Control / Input Radius**: `10px`
- **Pills / Chips / Badges**: `999px` (full pill)
- **Card Border & Shadow**: `1px solid #E6E9E0`, subtle elevation `0 8px 24px -18px rgba(15, 19, 16, 0.25)`
- **Completed State**: `#E6F7EC` soft tint or `#1FBF5F` subtle border highlight with `#16A64E` check badge.
- **Navigation**: Sticky bottom tab bar (`5` items: 今天 / 计划 / 记录 / 图表 / 打卡) with clean active indicator in `#16A64E`.
