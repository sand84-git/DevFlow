#!/usr/bin/env python3
"""
DevFlow 프로젝트 구조 검증 스크립트.
프로젝트 루트에서 실행: python scripts/validate_structure.py

필수 파일/디렉토리 존재 여부와 기본 설정을 검증합니다.
"""

import os
import sys
import json

# 프로젝트 루트 (스크립트 위치 기준 2단계 위)
PROJECT_ROOT = os.getcwd()

# 필수 파일 목록
REQUIRED_FILES = [
    "package.json",
    "tsconfig.json",
    "tailwind.config.ts",
    "next.config.js",
    "CLAUDE.md",
    "src/types/index.ts",
    "src/app/layout.tsx",
    "src/app/page.tsx",
    "src/app/globals.css",
    "src/app/api/ai/parse/route.ts",
    "src/lib/db/index.ts",
    "src/lib/store/scheduleStore.ts",
    "src/lib/store/todoStore.ts",
    "src/lib/store/uiStore.ts",
    "src/lib/ai/parser.ts",
    "src/lib/ai/fallbackParser.ts",
    "src/lib/ai/smartScheduler.ts",
    "src/lib/calendar/holidays.ts",
    "src/components/Timeline/TimelineView.tsx",
    "src/components/Input/NaturalInput.tsx",
    "src/components/Schedule/ScheduleModal.tsx",
    "src/components/Todo/TodoSidebar.tsx",
]

# 필수 npm 패키지
REQUIRED_PACKAGES = [
    "next",
    "react",
    "typescript",
    "tailwindcss",
    "zustand",
    "dexie",
    "date-fns",
    "korean-lunar-calendar",
    "@dnd-kit/core",
    "uuid",
]

def check_files():
    """필수 파일 존재 확인"""
    print("\n📁 필수 파일 검증")
    print("=" * 50)
    missing = []
    for f in REQUIRED_FILES:
        path = os.path.join(PROJECT_ROOT, f)
        if os.path.exists(path):
            print(f"  ✅ {f}")
        else:
            print(f"  ❌ {f} — 없음")
            missing.append(f)
    return missing

def check_packages():
    """필수 npm 패키지 확인"""
    print("\n📦 필수 패키지 검증")
    print("=" * 50)
    pkg_path = os.path.join(PROJECT_ROOT, "package.json")
    if not os.path.exists(pkg_path):
        print("  ❌ package.json 없음")
        return REQUIRED_PACKAGES

    with open(pkg_path, "r") as f:
        pkg = json.load(f)

    deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
    missing = []
    for p in REQUIRED_PACKAGES:
        if p in deps:
            print(f"  ✅ {p}: {deps[p]}")
        else:
            print(f"  ❌ {p} — 미설치")
            missing.append(p)
    return missing

def check_env():
    """환경변수 파일 확인"""
    print("\n🔑 환경변수 검증")
    print("=" * 50)
    env_path = os.path.join(PROJECT_ROOT, ".env.local")
    if os.path.exists(env_path):
        with open(env_path, "r") as f:
            content = f.read()
        if "ANTHROPIC_API_KEY" in content:
            print("  ✅ .env.local에 ANTHROPIC_API_KEY 설정됨")
            return True
        else:
            print("  ⚠️  .env.local 존재하지만 ANTHROPIC_API_KEY 없음")
            return False
    else:
        print("  ⚠️  .env.local 없음 (Stage 3 전에 필요)")
        return False

def check_typescript():
    """tsconfig strict 모드 확인"""
    print("\n⚙️  TypeScript 설정 검증")
    print("=" * 50)
    ts_path = os.path.join(PROJECT_ROOT, "tsconfig.json")
    if not os.path.exists(ts_path):
        print("  ❌ tsconfig.json 없음")
        return False

    with open(ts_path, "r") as f:
        content = f.read()
        # 간단한 문자열 검사 (JSON 코멘트 때문에 json.load 불가할 수 있음)
        if '"strict": true' in content or '"strict":true' in content:
            print("  ✅ strict mode 활성화")
            return True
        else:
            print("  ⚠️  strict mode가 비활성화 상태일 수 있음")
            return False

def main():
    print("🔍 DevFlow 프로젝트 구조 검증")
    print(f"   프로젝트 경로: {PROJECT_ROOT}")

    missing_files = check_files()
    missing_packages = check_packages()
    has_env = check_env()
    has_strict = check_typescript()

    print("\n" + "=" * 50)
    print("📊 검증 결과 요약")
    print("=" * 50)

    total_issues = len(missing_files) + len(missing_packages)

    if total_issues == 0:
        print("  🎉 모든 필수 항목이 존재합니다!")
    else:
        if missing_files:
            print(f"\n  ❌ 누락된 파일 {len(missing_files)}개:")
            for f in missing_files:
                print(f"     - {f}")
        if missing_packages:
            print(f"\n  ❌ 미설치 패키지 {len(missing_packages)}개:")
            print(f"     npm install {' '.join(missing_packages)}")

    if not has_env:
        print("\n  ⚠️  API 키 미설정 (Stage 3 전에 필요):")
        print('     echo "ANTHROPIC_API_KEY=sk-ant-..." > .env.local')

    if not has_strict:
        print("\n  ⚠️  TypeScript strict 모드 확인 필요")

    print()
    return 0 if total_issues == 0 else 1

if __name__ == "__main__":
    sys.exit(main())
