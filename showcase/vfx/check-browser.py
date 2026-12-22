"""Headless checks for the two standalone HTML files. Install Playwright and Chromium."""
import argparse
from pathlib import Path
import shutil

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument("--viewer", type=Path, help="Also exercise the proof viewer with embedded movies")
parser.add_argument("--keyer", type=Path, default=ROOT / "skills/open-mograph/scripts/screen-key.html")
parser.add_argument("--screenshots", type=Path)
args = parser.parse_args()


def snap(page, name):
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
        page.screenshot(full_page=True, path=str(args.screenshots / f"{name}.png"))


def check_sizes(page, name):
    for w, h in [(1360, 888), (1024, 720), (790, 820), (768, 1024), (390, 844), (320, 710)]:
        page.set_viewport_size(dict(width=w, height=h))
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (name, w)
        if w in (320, 390, 1360):
            snap(page, f"{name}-{w}")
    page.set_viewport_size(dict(width=1360, height=888))


def keyer(page):
    page.locator("#status").filter(has_text="both").wait_for()
    check_sizes(page, "screen-key")
    page.locator('[data-view="matte"]').click()

    def sample(x, y):
        return page.locator("#view").evaluate("""async (v, p) => {
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          return [...v.getContext('2d').getImageData(...p,1,1).data];
        }""", [x, y])

    assert sample(30, 460) == [0, 0, 0, 255]
    view = page.locator("#view")
    view.press("ArrowRight")
    assert page.locator("#measure").evaluate("el=>el.open")
    def check_probe(x, y):
        pixel = sample(x, y)
        values = " ".join(page.locator("#values").inner_text().split())
        assert f"x {x} y {y}" in values and f"{pixel[0]} / 255" in values, values
        assert page.locator("#crop").evaluate(
            "v=>[...v.getContext('2d').getImageData(15,15,1,1).data]") == pixel
    check_probe(208, 335)
    view.press("ArrowUp")
    check_probe(208, 334)
    options = page.locator("#options")
    assert "--screen 1ad61a --balance 0.32 --black 0.009 --white 0.978 --despill 1 --clean empty.png" in options.text_content()
    page.locator("summary").last.click()
    assert options.is_visible()
    check_sizes(page, "probe")
    page.locator("#useEmpty").uncheck()
    assert "--clean" not in options.text_content()
    assert sample(30, 460)[0] > 0
    page.locator("#useEmpty").check()
    assert sample(210, 100)[0] > 240
    for el in ["save", "saveMatte"]:
        with page.expect_download() as download:
            page.locator("#" + el).click()
        assert download.value.path().read_bytes().startswith(b"\x89PNG\r\n\x1a\n")
    page.locator('[data-bg="#000000"]').click()
    assert sample(0, 0) == [0, 0, 0, 255]
    page.locator('[data-bg="#ffffff"]').click()
    assert sample(0, 0) == [255, 255, 255, 255]
    page.locator("#black").fill("0.999")
    assert float(page.locator("#white").input_value()) == 1
    page.locator("#white").fill("0.001")
    assert float(page.locator("#black").input_value()) == 0
    assert "--black 0 --white 0.001" in options.text_content()
    page.locator("#reset").click()
    page.locator('[data-view="matte"]').click()
    view.click(position={"x": 10, "y": 10})
    chosen = page.locator("#values").text_content()
    page.locator("#sample").click()
    view.hover(position={"x": 150, "y": 150})
    assert page.locator("#values").text_content() == chosen
    view.press("Enter")
    page.locator("#status").filter(has_text="White stays").wait_for()
    assert page.locator("#color").input_value()[1:] in options.text_content()


def viewer(page):
    page.locator(".card img").first.wait_for()
    page.evaluate("()=>document.fonts.ready")
    check_sizes(page, "proof")
    page.set_viewport_size(dict(width=390, height=844))
    for index in range(3):
        page.locator("#mobile button").nth(index).click()
        assert page.locator(".card:visible").count() == 1
        assert page.locator(".card").nth(index).is_visible()
    page.locator(".art:visible").click()
    assert page.evaluate("document.querySelector('#inspect').scrollWidth<=innerWidth")
    snap(page, "proof-dialog")
    page.keyboard.press("Escape")
    page.set_viewport_size(dict(width=1360, height=888))
    for mode in ["source", "pass", "result"]:
        page.locator(f'.tabs [data-mode="{mode}"]').click()
        assert page.locator("#shots").get_attribute("data-mode") == mode
        assert page.locator(".art img").evaluate_all("""async items => {
          await Promise.all(items.map(i=>i.decode()));
          return items.every(i=>i.naturalWidth===1080 && i.naturalHeight===1080);
        }""")
    page.locator(".art").first.click()
    for i in range(3):
        page.locator("#which button").nth(i).click()
        assert page.locator("#pair option").count() == 4
        for j in range(4):
            page.locator("#pair").select_option(str(j))
            pair = page.locator("#compare img").evaluate_all("""async items => {
              await Promise.all(items.map(i=>i.decode()));
              return items.map(i=>[i.naturalWidth,i.alt]);
            }""")
            assert pair[0] != pair[1] and all(v[0] == 1080 for v in pair)
            if j == 3:
                assert page.locator("#detail").is_checked()
                assert ["11.82", "15.007", "144 to 81"][i] in page.locator("#takeaway").inner_text()
                if i == 2:
                    # The right image is underneath the left one in the DOM.
                    values = page.evaluate("""() => ['lhs','rhs'].map(id => {
                      const ctx = document.createElement('canvas').getContext('2d');
                      ctx.drawImage(document.getElementById(id),302,800,1,1,0,0,1,1);
                      return ctx.getImageData(0,0,1,1).data[0];
                    })""")
                    assert values == [144, 81], values
                snap(page, f"proof-detail-{i+1}")
            slider = page.locator("#split")
            slider.fill("25")
            slider.press("ArrowRight")
            assert slider.input_value() == "26"
            assert "26%" in page.locator("#compare").get_attribute("style")
            page.locator("#detail").check()
            assert page.locator("#lhs").evaluate("img=>img.width>3*img.parentNode.clientWidth")
            page.locator("#detail").uncheck()
    page.keyboard.press("Escape")
    page.locator("#methodLink").click()
    assert page.locator("#method a").count() == 7
    page.keyboard.press("Escape")

    film = page.locator("#film")
    assert film.evaluate("v=>[v.videoWidth,v.videoHeight,v.duration]") == [1620, 540, 4]

    def check_frame(n):
        result = film.evaluate("""async v=>{
          if(v.seeking)await new Promise(r=>v.addEventListener('seeked',r,{once:true}));
          const test=document.createElement('canvas');
          test.width=1620;test.height=540;
          const c=test.getContext('2d',{willReadFrequently:true});
          c.drawImage(v,0,0);
          const matches=Array.from(document.querySelectorAll('.art canvas')).map((node,i)=>{
            const pixels=node.getContext('2d').getImageData(0,0,540,540).data;
            const ref=c.getImageData(i*540,0,540,540).data;
            return pixels.every((value,j)=>Math.abs(value-ref[j])<=2);
          });
          return [Math.floor(v.currentTime*60),...matches];
        }""")
        assert result == [n, True, True, True], result

    page.locator("#seek").fill("87")
    check_frame(87)
    page.locator("#next").click()
    check_frame(88)
    page.locator("#back").click()
    check_frame(87)
    page.locator("#rate").select_option("0.5")
    assert film.evaluate("v=>v.playbackRate") == .5
    page.locator("#rate").select_option("1")
    page.locator(".tabs [data-mode=hero]").click()
    page.locator("#play").click()
    page.locator('#play[aria-pressed="true"]').wait_for()
    page.locator('#play[aria-pressed="false"]').wait_for()
    assert film.evaluate("v=>v.ended && !v.error")
    assert page.locator("#seek").input_value() == "239"
    assert not page.locator("#status").inner_text()
    print("Movie", film.evaluate("v=>v.getVideoPlaybackQuality().totalVideoFrames"), "frames including seeks")
    snap(page, "proof-end")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"), headless=True)
    for file, test in [(args.keyer, keyer), (args.viewer, viewer)]:
        if not file:
            continue
        page = browser.new_page(accept_downloads=True)
        errors, requests = [], []
        page.on("pageerror", lambda err: errors.append(str(err)[:160]))
        page.on("request", lambda req: requests.append(req.url[:80]))
        page.set_default_timeout(60_000)
        page.set_content(file.read_text())
        test(page)
        assert not errors, errors
        assert not any(url.startswith("http") for url in requests), requests
        print("Verified offline", file, flush=True)
        page.close()
    browser.close()
