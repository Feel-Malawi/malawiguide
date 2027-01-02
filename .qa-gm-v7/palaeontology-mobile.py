import sys
from playwright.sync_api import sync_playwright
base="https://feelmalawi.com"
routes=[
    ("/deep-time/#malawisaurus",["#malawisaurus","#chiweta","#chiwondo","#karonga"],["Malawisaurus","Karongasaurus","Lende chiweta","Kembawacela","Chiwondo Beds"]),
    ("/gems-geology/#fossils",["#fossils"],["Malawisaurus","Karongasaurus"]),
    ("/destinations/karonga-cultural-and-museum-centre/#area-research-0",["#area-research-0"],["Meet Malawisaurus","reconstruction"])
]
checks=[]
def check(name,value):
    ok=bool(value)
    checks.append(ok)
    print("CHECK",name,"PASS" if ok else "FAIL",flush=True)
with sync_playwright() as pw:
    browser=pw.webkit.launch()
    print("ENGINE WebKit",browser.version,flush=True)
    opts=pw.devices.get("iPhone 16 Pro",pw.devices.get("iPhone 15 Pro",pw.devices["iPhone 13 Pro"])).copy()
    opts.pop("default_browser_type",None)
    opts.update(viewport={"width":402,"height":874},screen={"width":402,"height":874},device_scale_factor=3,has_touch=True,is_mobile=True)
    ctx=browser.new_context(**opts)
    for route,anchors,terms in routes:
        page=ctx.new_page()
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        try:
            response=page.goto(base+route,wait_until="domcontentloaded",timeout=45000)
            check(route+" HTTP 200",response.status==200)
            for anchor in anchors:
                page.locator(anchor).first.wait_for(state="visible",timeout=20000)
                page.locator(anchor).first.scroll_into_view_if_needed()
                check(route+" visible anchor "+anchor,page.locator(anchor).count()==1)
            page.wait_for_timeout(1200)
            contents=page.locator("body").inner_text()
            for term in terms:
                check(route+" text "+term,term.lower() in contents.lower())
            dims=page.evaluate("() => [innerWidth, document.documentElement.scrollWidth,innerHeight,devicePixelRatio,navigator.maxTouchPoints]")
            print("DIMENSIONS",route,dims,flush=True)
            check(route+" viewport and device scale",dims[0]==402 and dims[2]==874 and dims[3]==3)
            # Linux WebKit may report maxTouchPoints=0 despite delivering touch events.
            # Capture actual events from the emulated tap rather than accepting a device flag.
            page.evaluate("""() => { window.__qaTapEvents=[]; for(const t of ['touchstart','touchend','pointerdown','pointerup','click']) document.addEventListener(t,e=>window.__qaTapEvents.push([t,e.pointerType||'']),true); }""")
            page.locator(anchors[0]).first.tap(timeout=15000)
            page.wait_for_timeout(450)
            events=page.evaluate("() => window.__qaTapEvents")
            print("TAP_EVENTS",route,events,flush=True)
            check(route+" actual emulated touch events",any(t[0]=="touchstart" for t in events) and any(t[0]=="touchend" for t in events))
            check(route+" horizontal fit",dims[1]<=dims[0]+1)
            check(route+" vertical scroll",page.evaluate("() => document.documentElement.scrollHeight > innerHeight"))
            if "deep-time" in route:
                link=page.locator('a[href*="gems-geology"]').filter(has_text="").first
                check(route+" crosslink exists",page.locator('a[href*="gems-geology"]').count()>0)
            if "gems-geology" in route:
                check(route+" crosslink deep time",page.locator('a[href*="deep-time"]').count()>0)
            if "museum-centre" in route:
                check(route+" dinosaur crosslink",page.locator('a[href*="deep-time/#malawisaurus"]').count()>0)
            print("JS_ERRORS",route,errors[:5],flush=True)
            check(route+" uncaught javascript",not errors)
            # Test actual navigation by tapping a real editorial link, not a non-interactive section.
            if "deep-time" in route:
                link=page.locator('a[href="/gems-geology/#fossils"]').first
                link.tap(timeout=15000)
                page.wait_for_url("**/gems-geology/#fossils",timeout=20000)
                check(route+" touch navigates to fossil geology",page.url.endswith("/gems-geology/#fossils"))
            if "gems-geology" in route:
                link=page.locator('a[href="/deep-time/#malawisaurus"]').first
                link.tap(timeout=15000)
                page.wait_for_url("**/deep-time/#malawisaurus",timeout=20000)
                check(route+" touch navigates to Malawisaurus",page.url.endswith("/deep-time/#malawisaurus"))
        except Exception as e:
            check(route+" exception "+str(e)[:250],False)
        finally:
            page.close()
    ctx.close()
    browser.close()
print("RESULT",sum(checks),"/",len(checks),flush=True)
sys.exit(0 if all(checks) else 1)
