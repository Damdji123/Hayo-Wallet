import os
import math
from PIL import Image, ImageDraw

OUTPUT_DIR = r"d:\SharedWallet\SharedWallet\Hayo-Wallet\assets\images\icons"
os.makedirs(OUTPUT_DIR, exist_ok=True)

# Colors from Hayo-Wallet design system
PRIMARY = (91, 77, 255, 255)         # #5B4DFF
PRIMARY_DARK = (65, 44, 231, 255)    # #412CE7
PRIMARY_LIGHT = (227, 223, 255, 255) # #E3DFFF
SECONDARY = (0, 110, 45, 255)        # #006E2D
SECONDARY_LIGHT = (127, 252, 151, 255) # #7FFC97
ON_SURFACE = (11, 28, 48, 255)       # #0B1C30
OUTLINE = (119, 117, 136, 255)       # #777588
WHITE = (255, 255, 255, 255)
TRANSPARENT = (0, 0, 0, 0)

SIZE = 512
FINAL_SIZE = 128

def new_canvas():
    return Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)

def save_icon(img, name):
    res = img.resize((FINAL_SIZE, FINAL_SIZE), Image.Resampling.LANCZOS)
    path = os.path.join(OUTPUT_DIR, f"{name}.png")
    res.save(path, "PNG")
    print(f"Generated {path}")

# 1. Fingerprint / Biometric Icon
def make_fingerprint():
    img = new_canvas()
    draw = ImageDraw.Draw(img)
    center = (SIZE // 2, SIZE // 2)

    # Draw concentric stylized fingerprint ridges
    radii = [60, 105, 150, 195, 240]
    line_w = 26

    # Ridge arcs
    for r in radii:
        bbox = [center[0] - r, center[1] - r + 20, center[0] + r, center[1] + r + 20]
        draw.arc(bbox, start=190, end=350, fill=PRIMARY, width=line_w)

    # Left and right loops
    draw.line([(center[0] - 60, center[1] + 20), (center[0] - 60, center[1] + 120)], fill=PRIMARY, width=line_w)
    draw.line([(center[0] + 60, center[1] + 20), (center[0] + 60, center[1] + 140)], fill=PRIMARY, width=line_w)

    draw.line([(center[0] - 105, center[1] + 20), (center[0] - 105, center[1] + 160)], fill=PRIMARY, width=line_w)
    draw.line([(center[0] + 105, center[1] + 20), (center[0] + 105, center[1] + 150)], fill=PRIMARY, width=line_w)

    draw.line([(center[0] - 150, center[1] + 20), (center[0] - 150, center[1] + 180)], fill=PRIMARY, width=line_w)
    draw.line([(center[0] + 150, center[1] + 20), (center[0] + 150, center[1] + 170)], fill=PRIMARY, width=line_w)

    save_icon(img, "fingerprint")

# 2. Shield Check (Fintech Security)
def make_shield_check():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    # Shield shape points
    # Top flat, sloped shoulders, pointed bottom curve
    shield_pts = [
        (256, 40),   # top center point
        (430, 85),   # top right
        (430, 240),  # right side
        (256, 470),  # bottom point
        (82, 240),   # left side
        (82, 85),    # top left
    ]
    draw.polygon(shield_pts, fill=SECONDARY)

    # Inner shield accent
    inner_pts = [
        (256, 75),
        (395, 110),
        (395, 230),
        (256, 430),
        (117, 230),
        (117, 110),
    ]
    draw.polygon(inner_pts, fill=(0, 138, 56, 255))

    # Checkmark inside shield
    chk_pts = [(185, 245), (235, 305), (335, 175)]
    draw.line(chk_pts[:2], fill=WHITE, width=38, joint="curve")
    draw.line(chk_pts[1:], fill=WHITE, width=38, joint="curve")

    # Smooth line endings
    draw.ellipse([185-19, 245-19, 185+19, 245+19], fill=WHITE)
    draw.ellipse([235-19, 305-19, 235+19, 305+19], fill=WHITE)
    draw.ellipse([335-19, 175-19, 335+19, 175+19], fill=WHITE)

    save_icon(img, "shield-check")

# 3. Mail / Envelope
def make_mail():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    # Envelope body
    x0, y0, x1, y1 = 60, 110, 452, 402
    r = 36
    draw.rounded_rectangle([x0, y0, x1, y1], radius=r, fill=PRIMARY)

    # Inner flap lines
    flap_pts = [(x0 + 16, y0 + 16), (256, 275), (x1 - 16, y0 + 16)]
    draw.line(flap_pts[:2], fill=WHITE, width=28, joint="curve")
    draw.line(flap_pts[1:], fill=WHITE, width=28, joint="curve")

    # Bottom diagonal fold accents
    draw.line([(x0 + 16, y1 - 16), (190, 240)], fill=(120, 110, 255, 255), width=20)
    draw.line([(x1 - 16, y1 - 16), (322, 240)], fill=(120, 110, 255, 255), width=20)

    save_icon(img, "mail")

# 4. Key (Password / Security)
def make_key():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    # Key head (circle with hole)
    head_center = (175, 175)
    r_head = 110
    draw.ellipse([head_center[0]-r_head, head_center[1]-r_head, head_center[0]+r_head, head_center[1]+r_head], fill=PRIMARY)
    r_hole = 48
    draw.ellipse([head_center[0]-r_hole, head_center[1]-r_hole, head_center[0]+r_hole, head_center[1]+r_hole], fill=TRANSPARENT)

    # Key shaft (diagonal down-right)
    draw.line([(240, 240), (410, 410)], fill=PRIMARY, width=42)
    draw.ellipse([410-21, 410-21, 410+21, 410+21], fill=PRIMARY)

    # Key teeth
    draw.line([(340, 340), (390, 290)], fill=PRIMARY, width=32)
    draw.ellipse([390-16, 290-16, 390+16, 290+16], fill=PRIMARY)
    draw.line([(390, 390), (430, 350)], fill=PRIMARY, width=32)
    draw.ellipse([430-16, 350-16, 430+16, 350+16], fill=PRIMARY)

    save_icon(img, "key")

# 5. Globe (Language / International)
def make_globe():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    center = (256, 256)
    r = 200

    # Outer circle
    draw.ellipse([center[0]-r, center[1]-r, center[0]+r, center[1]+r], outline=PRIMARY, width=32)

    # Vertical meridian ellipses
    draw.ellipse([center[0]-110, center[1]-r, center[0]+110, center[1]+r], outline=PRIMARY, width=24)
    draw.line([(center[0], center[1]-r), (center[0], center[1]+r)], fill=PRIMARY, width=24)

    # Horizontal latitude lines
    draw.line([(center[0]-r+20, center[1]), (center[0]+r-20, center[1])], fill=PRIMARY, width=28)
    draw.arc([center[0]-r, center[1]-r-50, center[0]+r, center[1]+r-50], start=30, end=150, fill=PRIMARY, width=22)
    draw.arc([center[0]-r, center[1]-r+50, center[0]+r, center[1]+r+50], start=210, end=330, fill=PRIMARY, width=22)

    save_icon(img, "globe")

# 6. Camera (Profile Avatar)
def make_camera():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    # Camera top notch
    draw.rounded_rectangle([186, 100, 326, 160], radius=16, fill=PRIMARY)

    # Camera body
    draw.rounded_rectangle([60, 150, 452, 420], radius=44, fill=PRIMARY)

    # Lens outer ring
    draw.ellipse([166, 195, 346, 375], fill=WHITE)
    draw.ellipse([196, 225, 316, 345], fill=PRIMARY_DARK)
    draw.ellipse([236, 265, 276, 305], fill=WHITE)

    # Flash dot
    draw.ellipse([380, 185, 410, 215], fill=WHITE)

    save_icon(img, "camera")

# 7. Arrow Left (Back Navigation)
def make_arrow_left():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    # Horizontal line
    draw.line([(140, 256), (390, 256)], fill=ON_SURFACE, width=44)
    draw.ellipse([390-22, 256-22, 390+22, 256+22], fill=ON_SURFACE)

    # Arrowhead
    draw.line([(260, 136), (140, 256)], fill=ON_SURFACE, width=44)
    draw.line([(260, 376), (140, 256)], fill=ON_SURFACE, width=44)
    draw.ellipse([260-22, 136-22, 260+22, 136+22], fill=ON_SURFACE)
    draw.ellipse([260-22, 376-22, 260+22, 376+22], fill=ON_SURFACE)
    draw.ellipse([140-22, 256-22, 140+22, 256+22], fill=ON_SURFACE)

    save_icon(img, "arrow-left")

# 8. Arrow Right (Action / Forward)
def make_arrow_right():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    # White arrow on transparent (for inside primary buttons)
    draw.line([(122, 256), (372, 256)], fill=WHITE, width=44)
    draw.ellipse([122-22, 256-22, 122+22, 256+22], fill=WHITE)

    # Arrowhead
    draw.line([(252, 136), (372, 256)], fill=WHITE, width=44)
    draw.line([(252, 376), (372, 256)], fill=WHITE, width=44)
    draw.ellipse([252-22, 136-22, 252+22, 136+22], fill=WHITE)
    draw.ellipse([252-22, 376-22, 252+22, 376+22], fill=WHITE)
    draw.ellipse([372-22, 256-22, 372+22, 256+22], fill=WHITE)

    save_icon(img, "arrow-right")

# 9. Lock (Encrypted Session)
def make_lock():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    # Shackle
    draw.arc([146, 70, 366, 290], start=180, end=0, fill=PRIMARY, width=40)
    draw.line([(146, 180), (146, 230)], fill=PRIMARY, width=40)
    draw.line([(366, 180), (366, 230)], fill=PRIMARY, width=40)

    # Body
    draw.rounded_rectangle([106, 210, 406, 450], radius=44, fill=PRIMARY)

    # Keyhole
    draw.ellipse([236, 280, 276, 320], fill=WHITE)
    draw.polygon([(246, 310), (266, 310), (272, 370), (240, 370)], fill=WHITE)

    save_icon(img, "lock")

# 10. Sparkle (Fintech badge)
def make_sparkle():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    # 4-pointed curved star
    pts = [
        (256, 40),
        (280, 220),
        (460, 256),
        (280, 292),
        (256, 472),
        (232, 292),
        (52, 256),
        (232, 220),
    ]
    draw.polygon(pts, fill=PRIMARY)

    # Mini companion sparkle
    draw.ellipse([380, 90, 420, 130], fill=SECONDARY)

    save_icon(img, "sparkle")

# 11. Checkmark
def make_check():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    pts = [(130, 260), (220, 360), (380, 150)]
    draw.line(pts[:2], fill=WHITE, width=48, joint="curve")
    draw.line(pts[1:], fill=WHITE, width=48, joint="curve")
    draw.ellipse([130-24, 260-24, 130+24, 260+24], fill=WHITE)
    draw.ellipse([220-24, 360-24, 220+24, 360+24], fill=WHITE)
    draw.ellipse([380-24, 150-24, 380+24, 150+24], fill=WHITE)

    save_icon(img, "check")

# 12. Refresh / Sync
def make_refresh():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    center = (256, 256)
    r = 170
    bbox = [center[0]-r, center[1]-r, center[0]+r, center[1]+r]

    # Two arc arrows
    draw.arc(bbox, start=25, end=155, fill=PRIMARY, width=36)
    draw.arc(bbox, start=205, end=335, fill=PRIMARY, width=36)

    # Arrow heads
    # Top right arrowhead
    draw.polygon([(390, 200), (430, 270), (350, 270)], fill=PRIMARY)
    # Bottom left arrowhead
    draw.polygon([(122, 312), (82, 242), (162, 242)], fill=PRIMARY)

    save_icon(img, "refresh")

# 13. Offline / Cloud Signal
def make_offline():
    img = new_canvas()
    draw = ImageDraw.Draw(img)

    # Cloud shape
    draw.ellipse([140, 170, 280, 310], fill=PRIMARY)
    draw.ellipse([230, 130, 390, 290], fill=PRIMARY)
    draw.rounded_rectangle([120, 250, 400, 360], radius=40, fill=PRIMARY)

    # Checkmark inside cloud
    draw.line([(210, 290), (245, 325)], fill=WHITE, width=24)
    draw.line([(245, 325), (315, 255)], fill=WHITE, width=24)

    save_icon(img, "offline")

# 14. Tab: Home / Wallet
def make_tab_home():
    img = new_canvas()
    draw = ImageDraw.Draw(img)
    # Wallet body
    draw.rounded_rectangle([80, 140, 432, 400], radius=44, fill=PRIMARY)
    # Wallet flap
    draw.rounded_rectangle([260, 220, 442, 320], radius=30, fill=PRIMARY_DARK)
    # Flap snap button
    draw.ellipse([370, 250, 410, 290], fill=WHITE)
    save_icon(img, "tab-home")

# 15. Tab: Groups (People)
def make_tab_groups():
    img = new_canvas()
    draw = ImageDraw.Draw(img)
    # Left person
    draw.ellipse([120, 140, 220, 240], fill=PRIMARY)
    draw.ellipse([80, 260, 260, 420], fill=PRIMARY)
    # Right person (front/active)
    draw.ellipse([270, 100, 390, 220], fill=PRIMARY)
    draw.ellipse([230, 230, 430, 420], fill=PRIMARY)
    save_icon(img, "tab-groups")

# 16. Tab: Activity / Ledger
def make_tab_activity():
    img = new_canvas()
    draw = ImageDraw.Draw(img)
    # Circular sync / activity arrows
    center = (256, 256)
    r = 160
    bbox = [center[0]-r, center[1]-r, center[0]+r, center[1]+r]
    draw.arc(bbox, start=30, end=150, fill=PRIMARY, width=38)
    draw.arc(bbox, start=210, end=330, fill=PRIMARY, width=38)
    # Arrow heads
    draw.polygon([(380, 200), (420, 270), (340, 270)], fill=PRIMARY)
    draw.polygon([(132, 312), (92, 242), (172, 242)], fill=PRIMARY)
    save_icon(img, "tab-activity")

# 17. Tab: Profile
def make_tab_profile():
    img = new_canvas()
    draw = ImageDraw.Draw(img)
    # Head
    draw.ellipse([176, 90, 336, 250], fill=PRIMARY)
    # Torso
    draw.ellipse([96, 270, 416, 520], fill=PRIMARY)
    save_icon(img, "tab-profile")

# 18. Tab: Plus (FAB)
def make_tab_plus():
    img = new_canvas()
    draw = ImageDraw.Draw(img)
    # Clean white plus
    draw.line([(256, 120), (256, 392)], fill=WHITE, width=48)
    draw.line([(120, 256), (392, 256)], fill=WHITE, width=48)
    draw.ellipse([256-24, 120-24, 256+24, 120+24], fill=WHITE)
    draw.ellipse([256-24, 392-24, 256+24, 392+24], fill=WHITE)
    draw.ellipse([120-24, 256-24, 120+24, 256+24], fill=WHITE)
    draw.ellipse([392-24, 256-24, 392+24, 256+24], fill=WHITE)
    save_icon(img, "tab-plus")

if __name__ == "__main__":
    make_fingerprint()
    make_shield_check()
    make_mail()
    make_key()
    make_globe()
    make_camera()
    make_arrow_left()
    make_arrow_right()
    make_lock()
    make_sparkle()
    make_check()
    make_refresh()
    make_offline()
    make_tab_home()
    make_tab_groups()
    make_tab_activity()
    make_tab_profile()
    make_tab_plus()
    print("All icons successfully generated!")
