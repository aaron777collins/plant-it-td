#!/usr/bin/env python3
"""Smoke test for the built plant-it-td.html: boots, navigates title -> mapSelect -> match."""
import sys, time, re
from playwright.sync_api import sync_playwright

import os
DIST = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.abspath("dist/plant-it-td.html")
errors = []

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True,
                          args=["--no-sandbox", "--disable-gpu", "--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    pg.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    pg.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)

    pg.goto(f"file://{DIST}", wait_until="load")
    pg.wait_for_timeout(1500)

    # 1. title screen
    pg.wait_for_selector(".title-play", timeout=8000)
    print("TITLE ok — logo:", pg.locator(".title-logo").count(), "tagline:", pg.locator(".title-tagline").inner_text()[:40])
    pg.screenshot(path="/tmp/smoke-title.png")

    # 2. map select
    pg.click(".title-play")
    pg.wait_for_selector(".map-cards", timeout=5000)
    cards = pg.locator(".map-cards > *")
    print("MAPSELECT ok — cards:", cards.count())

    # 3. start course 1 (first unlocked card)
    started = False
    for i in range(cards.count()):
        c = cards.nth(i)
        if c.locator(".cc-lock").count() == 0 and c.locator(".cc-lock").is_hidden():
            c.click()
            started = True
            break
    if not started:
        cards.first.click()
    pg.wait_for_timeout(1000)
    screen = pg.evaluate("document.body.dataset.screen")
    print("after card click -> screen:", screen)
    if screen != "match":
        # try clicking the card element itself / a play affordance
        pg.locator(".map-cards > *").first.click()
        pg.wait_for_timeout(1000)
        screen = pg.evaluate("document.body.dataset.screen")
        print("retry -> screen:", screen)
    pg.wait_for_selector(".match-caps, .pk-cap", timeout=5000)
    pg.wait_for_timeout(1500)
    hud = pg.locator(".pk-cap").count()
    ribbon = pg.locator(".pk-ribbon").count()
    dock = pg.locator("[class*=packet], [class*=dock]").count()
    print("MATCH ok — screen:", pg.evaluate("document.body.dataset.screen"),
          "capsules:", hud, "ribbons:", ribbon, "dock-ish:", dock)

    # 3b. gameplay controls: send wave (Space), pause (P), pick a packet + tap canvas, then quit via modal
    pg.keyboard.press("Space")
    pg.wait_for_timeout(2500)
    pg.keyboard.press("KeyP")
    pg.wait_for_timeout(400)
    paused = pg.locator(".match-paused-text").count()
    pg.keyboard.press("KeyP")
    pg.wait_for_timeout(300)
    print("CONTROLS — paused ribbon:", paused, "after space/p")
    pkt = pg.locator(".pk-dock .pk-card").first
    if pkt.count():
        pkt.click()
        pg.locator("#world").click(position={"x": 200, "y": 200})
        pg.wait_for_timeout(400)
    menu = pg.locator("[aria-label='Back to Garden']").first
    if menu.count():
        menu.click()
        pg.wait_for_selector(".pk-modal", timeout=3000)
        pg.locator(".pk-modal-btns button").first.click()
        pg.wait_for_timeout(800)
        print("QUIT -> screen:", pg.evaluate("document.body.dataset.screen"))
        # results -> garden
        gbtn = pg.get_by_role("button", name=re.compile("Garden|Growing", re.I)).first
        if gbtn.count():
            gbtn.click()
            pg.wait_for_timeout(900)
            print("GARDEN -> screen:", pg.evaluate("document.body.dataset.screen"),
                  "plots:", pg.locator("[class*=plot], [class*=bed]").count())
            pg.screenshot(path="/tmp/smoke-garden.png")
    pg.screenshot(path="/tmp/smoke-results.png")

    # 4. mobile title
    m = b.new_page(viewport={"width": 390, "height": 844})
    m.goto(f"file://{DIST}", wait_until="load")
    m.wait_for_timeout(1200)
    m.screenshot(path="/tmp/smoke-mobile.png")
    b.close()

real = [e for e in errors if "favicon" not in e.lower()]
print(f"\nERRORS ({len(real)}):")
for e in real[:15]:
    print(" ", e[:200])
print("SMOKE", "FAIL" if real else "PASS")
sys.exit(1 if real else 0)