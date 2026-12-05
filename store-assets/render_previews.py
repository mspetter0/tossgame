"""앱인토스 [미리보기 및 스크린샷] 규격 이미지 생성.

- 세로 636x1048 PNG 4장 (RGB, 투명 없음)
- 가로 1504x741 PNG 1장 (RGB, 투명 없음)

HTML(Playwright 2x 렌더 → LANCZOS 1/2 축소)로 만든다.
캡처 원본: store-assets/_capture/  (tools/capture_preview.py로 실제 플레이 후 촬영)
"""
import os
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = '/workspace/projects/toss-brain-challenge'
SA = f'{ROOT}/store-assets'
CAP = f'{SA}/_capture'
FONT = f'{ROOT}/src/assets/fonts'

P = 'file://' + CAP

BASE_CSS = f"""
@font-face {{ font-family:'Pretendard'; src:url('file://{FONT}/Pretendard-Regular.woff2') format('woff2'); font-weight:400; }}
@font-face {{ font-family:'Pretendard'; src:url('file://{FONT}/Pretendard-SemiBold.woff2') format('woff2'); font-weight:600; }}
@font-face {{ font-family:'Pretendard'; src:url('file://{FONT}/Pretendard-Bold.woff2') format('woff2'); font-weight:700 900; }}
* {{ margin:0; padding:0; box-sizing:border-box; }}
body {{ font-family:'Pretendard',-apple-system,'Apple SD Gothic Neo',sans-serif;
  -webkit-font-smoothing:antialiased; background:#05080f; }}

.bg {{ position:absolute; inset:0;
  background:
    radial-gradient(78% 52% at 50% -6%, rgba(49,130,246,.30), transparent 62%),
    radial-gradient(60% 40% at 104% 76%, rgba(160,141,255,.17), transparent 66%),
    radial-gradient(52% 38% at -4% 64%, rgba(46,224,166,.10), transparent 62%),
    linear-gradient(178deg,#0a1426 0%,#070c17 56%,#05080f 100%); }}
.grid {{ position:absolute; inset:0;
  background-image:
    linear-gradient(rgba(255,255,255,.042) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,.042) 1px, transparent 1px);
  background-size:34px 34px;
  -webkit-mask-image:radial-gradient(74% 64% at 50% 32%, #000 8%, transparent 84%);
  mask-image:radial-gradient(74% 64% at 50% 32%, #000 8%, transparent 84%); }}

.head {{ position:absolute; left:40px; right:40px; top:26px; height:24px;
  display:flex; align-items:center; justify-content:space-between; }}
.brand {{ display:flex; align-items:center; gap:9px; }}
.mark {{ width:24px; height:24px; border-radius:8px;
  background:linear-gradient(145deg,#6aa8ff,#1b64da);
  box-shadow:0 6px 16px -6px rgba(49,130,246,.95), inset 0 0 0 1px rgba(255,255,255,.26);
  display:grid; place-items:center; }}
.mark::after {{ content:''; width:8px; height:8px; border-radius:50%; background:#fff;
  box-shadow:0 0 0 3px rgba(255,255,255,.22); }}
.brand b {{ font-size:14.5px; font-weight:700; color:rgba(255,255,255,.80); letter-spacing:.1px; }}
.dots {{ display:flex; align-items:center; gap:5px; }}
.dots i {{ display:block; width:5px; height:5px; border-radius:99px; background:rgba(255,255,255,.20); }}
.dots i.on {{ width:15px; background:var(--accent); box-shadow:0 0 10px var(--accent); }}

.copy {{ position:absolute; left:40px; right:40px; top:68px; }}
.kicker {{ font-size:12.5px; font-weight:700; letter-spacing:2.6px; color:var(--accent); opacity:.96; }}
h1 {{ margin-top:9px; font-size:43px; line-height:1.19; font-weight:800;
  letter-spacing:-1.7px; color:#ffffff; }}
h1 span {{ display:block; }}
h1 .soft {{ color:#c2d1e6; }}
h1 .ac {{ color:var(--accent); }}

.stage {{ position:absolute; left:0; right:0; top:216px; display:flex; justify-content:center; }}
.halo {{ position:absolute; left:50%; top:250px; width:560px; height:600px; transform:translateX(-50%);
  background:radial-gradient(50% 50% at 50% 50%, rgba(49,130,246,.32), transparent 70%);
  filter:blur(20px); }}
.phone {{ position:relative; width:384px; height:812.4px; border-radius:46px; padding:8px;
  background:linear-gradient(158deg,#22324f 0%,#0d1524 44%,#070c15 100%);
  box-shadow:0 0 0 1px rgba(255,255,255,.13), 0 34px 70px -28px rgba(0,0,0,.95),
             0 0 70px rgba(49,130,246,.20), inset 0 1px 0 rgba(255,255,255,.22); }}
.phone img {{ display:block; width:368px; height:796.4px; border-radius:38px; }}
"""


def page(body, css_ext='', w=636, h=1048, accent='#6AA8FF'):
    return f"""<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><style>
html,body {{ width:{w}px; height:{h}px; overflow:hidden; }}
.canvas {{ position:relative; width:{w}px; height:{h}px; overflow:hidden; --accent:{accent}; }}
{BASE_CSS}
{css_ext}
</style></head><body><div class="canvas">
<div class="bg"></div><div class="grid"></div>
{body}
</div></body></html>"""


def head(active=1, accent='#6AA8FF'):
    dots = ''.join(f'<i class="{"on" if i == active else ""}"></i>' for i in range(1, 5))
    return f"""<div class="head">
  <div class="brand"><span class="mark"></span><b>브레인 펄스 60</b></div>
  <div class="dots">{dots}</div>
</div>"""


def copy_block(kicker, l1, l2, l1_cls='', l2_cls=''):
    return f"""<div class="copy">
  <div class="kicker">{kicker}</div>
  <h1><span class="{l1_cls}">{l1}</span><span class="{l2_cls}">{l2}</span></h1>
</div>"""


# ---------------------------------------------------------------- 1. 홈
def s1():
    body = head(1, '#6AA8FF') + copy_block('60-SECOND BRAIN TEST', '하루 60초,', '내 두뇌 순위는?', 'soft') + f"""
<div class="halo"></div>
<div class="stage"><div class="phone"><img src="{P}/home.png"></div></div>"""
    return page(body, accent='#6AA8FF')


# ---------------------------------------------------------------- 2. 플레이
def s2():
    body = head(2, '#FFB020') + copy_block('4 STAGES · 15 SEC EACH', '4가지 두뇌·순발력', '챌린지', 'soft', 'ac') + f"""
<div class="halo"></div>
<div class="stage"><div class="phone"><img src="{P}/play_stroop.png"></div></div>"""
    return page(body, accent='#FFB020')


# ---------------------------------------------------------------- 3. 결과
def s3():
    body = head(3, '#3EC9F7') + copy_block('BRAIN REPORT', '4가지 영역 정밀', '두뇌 리포트', 'soft') + f"""
<div class="halo"></div>
<div class="stage"><div class="phone"><img src="{P}/result.png"></div></div>"""
    return page(body, accent='#3EC9F7')


# ---------------------------------------------------------------- 4-A. 공유 카드 히어로
def s4():
    css = """
.cardhero { position:absolute; left:50%; top:200px; width:522px; height:652.5px;
  transform:translateX(-50%) rotate(-2.2deg); border-radius:36px; overflow:hidden;
  box-shadow:0 44px 80px -34px rgba(0,0,0,.95), 0 0 0 1px rgba(255,255,255,.13),
             0 0 100px rgba(49,130,246,.28); }
.cardhero img { display:block; width:100%; height:100%; object-fit:cover; }
.chips { position:absolute; left:0; right:0; top:892px; display:flex; justify-content:center; gap:9px; }
.cap { position:absolute; left:0; right:0; top:966px; text-align:center;
  font-size:15px; font-weight:600; letter-spacing:-.3px; color:rgba(255,255,255,.40); }
.chip { display:inline-flex; align-items:center; gap:7px; height:38px; padding:0 16px; border-radius:999px;
  font-size:14.5px; font-weight:700; letter-spacing:-.2px;
  background:rgba(255,255,255,.055); border:1px solid rgba(255,255,255,.12); color:#cbd8ea; }
.chip.amber { color:#FFD76A; border-color:rgba(255,176,32,.42); background:rgba(255,176,32,.12); }
.chip .d { width:6px; height:6px; border-radius:50%; background:#2EE0A6; box-shadow:0 0 8px #2EE0A6; }
.chip.amber .d { background:#FFD76A; box-shadow:0 0 8px #FFB020; }
"""
    body = head(4, '#A08DFF') + copy_block('DAILY RANKING · SHARE', '오늘의 랭킹 &', '결과 카드 공유', 'soft') + f"""
<div class="halo" style="top:250px"></div>
<div class="cardhero"><img src="{P}/share_card.png"></div>
<div class="chips">
  <span class="chip amber"><span class="d"></span>NEW BEST</span>
  <span class="chip"><span class="d"></span>오늘 상위 0.3%</span>
  <span class="chip"><span class="d"></span>랭킹 1위</span>
</div>
<div class="cap">결과 카드는 이미지로 저장하거나 친구에게 보낼 수 있어요</div>"""
    return page(body, css, accent='#A08DFF')


# ---------------------------------------------------------------- 가로 1504x741
def wide():
    css = """
.row { position:absolute; inset:0; display:flex; align-items:center; padding:0 62px; gap:26px; }
.left { width:566px; flex:0 0 auto; padding-bottom:6px; }
.lbrand { display:flex; align-items:center; gap:16px; }
.lbrand .mark2 { width:52px; height:52px; border-radius:16px;
  background:linear-gradient(145deg,#6aa8ff,#1b64da);
  box-shadow:0 12px 26px -10px rgba(49,130,246,.95), inset 0 0 0 1px rgba(255,255,255,.26);
  display:grid; place-items:center; }
.lbrand .mark2::after { content:''; width:17px; height:17px; border-radius:50%; background:#fff;
  box-shadow:0 0 0 6px rgba(255,255,255,.22); }
.lbrand b { font-size:58px; font-weight:900; letter-spacing:-2.1px; color:#f5f8ff; line-height:1; }
.lbrand b em { font-style:normal; color:#6aa8ff; margin-left:8px; }
.lsub { margin-top:14px; font-size:27px; font-weight:700; letter-spacing:-.6px; color:#c8d3e6; }
.lsub b { color:#2ee0a6; font-weight:800; }
.games { display:grid; grid-template-columns:274px 274px; gap:12px; margin-top:26px; }
.game { display:flex; align-items:center; gap:13px; height:74px; padding:0 15px; border-radius:18px;
  background:linear-gradient(180deg, rgba(255,255,255,.075), rgba(255,255,255,.03));
  border:1px solid rgba(255,255,255,.10); box-shadow:0 18px 34px -26px #000; }
.gi { width:42px; height:42px; flex:0 0 auto; border-radius:13px; display:grid; place-items:center;
  border:1px solid; background:var(--soft); color:var(--accent); }
.gi svg { width:21px; height:21px; }
.gt { display:flex; flex-direction:column; gap:2px; }
.gn { font-size:20px; font-weight:800; letter-spacing:-.5px; color:#f5f8ff; }
.gn i { font-style:normal; font-size:14px; font-weight:800; color:var(--accent); margin-right:6px; }
.gd { font-size:13.5px; font-weight:600; color:#94a3bd; }
.pills { display:flex; gap:9px; margin-top:22px; }
.pill { display:inline-flex; align-items:center; gap:7px; height:36px; padding:0 15px; border-radius:999px;
  background:rgba(255,255,255,.055); border:1px solid rgba(255,255,255,.10);
  font-size:14.5px; font-weight:700; color:#c8d3e6; letter-spacing:-.2px; }
.pill .dt { width:6px; height:6px; border-radius:50%; background:#2ee0a6; box-shadow:0 0 9px #2ee0a6; }
.pill.blue .dt { background:#6aa8ff; box-shadow:0 0 9px #6aa8ff; }
.pill.violet .dt { background:#a08dff; box-shadow:0 0 9px #a08dff; }

.shots { position:relative; display:flex; align-items:center; gap:20px; }
.shot { position:relative; width:246px; height:520.4px; border-radius:30px; padding:6px;
  background:linear-gradient(158deg,#22324f 0%,#0d1524 44%,#070c15 100%);
  box-shadow:0 0 0 1px rgba(255,255,255,.12), 0 26px 56px -24px rgba(0,0,0,.95),
             0 0 60px rgba(49,130,246,.16), inset 0 1px 0 rgba(255,255,255,.2); }
.shot img { display:block; width:234px; height:506.8px; border-radius:24px; }
.shot.mid { transform:translateY(-14px); box-shadow:0 0 0 1px rgba(255,255,255,.16),
  0 30px 60px -22px rgba(0,0,0,.95), 0 0 70px rgba(255,176,32,.22), inset 0 1px 0 rgba(255,255,255,.24); }
.halo2 { position:absolute; left:50%; top:50%; width:900px; height:620px; transform:translate(-50%,-50%);
  background:radial-gradient(50% 50% at 50% 50%, rgba(49,130,246,.26), transparent 70%); filter:blur(24px); }
"""
    body = f"""
<div class="row">
  <div class="left">
    <div class="lbrand"><span class="mark2"></span><b>브레인 펄스<em>60</em></b></div>
    <div class="lsub"><b>60초</b> 두뇌·순발력 챌린지</div>
    <div class="games">
      <div class="game" style="--accent:#2ee0a6;--soft:rgba(46,224,166,.13)">
        <span class="gi" style="border-color:rgba(46,224,166,.35)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12l1-8.5Z"/></svg>
        </span>
        <span class="gt"><span class="gn"><i>1</i>순간 반응</span><span class="gd">초록불에만 탭</span></span>
      </div>
      <div class="game" style="--accent:#ffb020;--soft:rgba(255,176,32,.13)">
        <span class="gi" style="border-color:rgba(255,176,32,.35)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21a9 9 0 1 1 9-9c0 2.2-1.8 3-3.5 3H16a2 2 0 0 0-1.4 3.4c.5.5.4 1.4-.2 1.9-.7.5-1.6.7-2.4.7Z"/><circle cx="8" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="10" r="1.2" fill="currentColor" stroke="none"/></svg>
        </span>
        <span class="gt"><span class="gn"><i>2</i>색깔 함정</span><span class="gd">글자 말고 색</span></span>
      </div>
      <div class="game" style="--accent:#a08dff;--soft:rgba(160,141,255,.13)">
        <span class="gi" style="border-color:rgba(160,141,255,.35)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>
        </span>
        <span class="gt"><span class="gn"><i>3</i>순간 기억</span><span class="gd">순서대로 따라 누르기</span></span>
      </div>
      <div class="game" style="--accent:#3ec9f7;--soft:rgba(62,201,247,.13)">
        <span class="gi" style="border-color:rgba(62,201,247,.35)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="2.5" width="15" height="19" rx="3"/><path d="M8 7h8M8 12h2M14 12h2M8 16.5h2M14 16.5h2"/></svg>
        </span>
        <span class="gt"><span class="gn"><i>4</i>스피드 암산</span><span class="gd">빠르게 정답 찾기</span></span>
      </div>
    </div>
    <div class="pills">
      <span class="pill"><span class="dt"></span>4스테이지 · 15초씩</span>
      <span class="pill blue"><span class="dt"></span>매일 00:00 랭킹</span>
      <span class="pill violet"><span class="dt"></span>실수 방어 쉴드</span>
    </div>
  </div>
  <div class="shots">
    <div class="halo2"></div>
    <div class="shot"><img src="{P}/home.png"></div>
    <div class="shot mid"><img src="{P}/play_stroop.png"></div>
    <div class="shot"><img src="{P}/result.png"></div>
  </div>
</div>"""
    return page(body, css, w=1504, h=741)


# ---------------------------------------------------------------- MS Store 1920x1080
MS_CSS = """
.row { position:absolute; inset:0; display:flex; align-items:center;
  justify-content:space-between; padding:0 92px; gap:40px; }
.left { width:660px; flex:0 0 auto; }
.lbrand { display:flex; align-items:center; gap:15px; margin-bottom:34px; }
.lbrand .mark2 { width:46px; height:46px; border-radius:14px;
  background:linear-gradient(145deg,#6aa8ff,#1b64da);
  box-shadow:0 12px 26px -10px rgba(49,130,246,.95), inset 0 0 0 1px rgba(255,255,255,.26);
  display:grid; place-items:center; }
.lbrand .mark2::after { content:''; width:15px; height:15px; border-radius:50%; background:#fff;
  box-shadow:0 0 0 5px rgba(255,255,255,.22); }
.lbrand b { font-size:25px; font-weight:800; letter-spacing:-.8px; color:rgba(255,255,255,.86); }
.lbrand b em { font-style:normal; color:var(--accent); margin-left:5px; }
.kicker { font-size:17px; font-weight:700; letter-spacing:3.4px; color:var(--accent); }
h1 { margin-top:18px; font-size:70px; line-height:1.16; font-weight:800;
  letter-spacing:-2.8px; color:#ffffff; }
h1 span { display:block; }
h1 .soft { color:#c2d1e6; }
h1 .ac { color:var(--accent); }
.lsub { margin-top:26px; font-size:24px; font-weight:600; line-height:1.5;
  letter-spacing:-.5px; color:#94a3bd; }
.pills { display:flex; flex-wrap:wrap; gap:10px; margin-top:36px; }
.pill { display:inline-flex; align-items:center; gap:8px; height:44px; padding:0 18px; border-radius:999px;
  background:rgba(255,255,255,.055); border:1px solid rgba(255,255,255,.11);
  font-size:17px; font-weight:700; color:#c8d3e6; letter-spacing:-.3px; }
.pill .dt { width:7px; height:7px; border-radius:50%; background:#2ee0a6; box-shadow:0 0 10px #2ee0a6; }
.pill.amber .dt { background:#ffb020; box-shadow:0 0 10px #ffb020; }
.pill.violet .dt { background:#a08dff; box-shadow:0 0 10px #a08dff; }
.pill.blue .dt { background:#6aa8ff; box-shadow:0 0 10px #6aa8ff; }

.shots { position:relative; display:flex; align-items:center; gap:24px; }
.shot { position:relative; width:300px; height:650px; border-radius:34px; padding:6px;
  background:linear-gradient(158deg,#22324f 0%,#0d1524 44%,#070c15 100%);
  box-shadow:0 0 0 1px rgba(255,255,255,.12), 0 30px 60px -26px rgba(0,0,0,.95),
             0 0 60px rgba(49,130,246,.16), inset 0 1px 0 rgba(255,255,255,.2); }
.shot img { display:block; width:288px; height:638px; border-radius:28px; object-fit:cover; }
.shot.mid { transform:translateY(-16px); width:316px; height:684px;
  box-shadow:0 0 0 1px rgba(255,255,255,.16), 0 34px 68px -24px rgba(0,0,0,.95),
             0 0 70px rgba(49,130,246,.24), inset 0 1px 0 rgba(255,255,255,.24); }
.shot.mid img { width:304px; height:672px; }
.halo2 { position:absolute; left:50%; top:50%; width:1040px; height:720px; transform:translate(-50%,-50%);
  background:radial-gradient(50% 50% at 50% 50%, rgba(49,130,246,.26), transparent 70%); filter:blur(26px); }
"""

VARIANTS = {
    1: dict(
        accent='#6AA8FF',
        kicker='BRAIN PULSE 60 · 60-SECOND CHALLENGE',
        l1=('60초, 두뇌를', 'soft'),
        l2=('최대 출력으로', 'ac'),
        sub='순발력 · 집중력 · 기억력 · 계산력<br>내 한계를 60초 동안 시험하세요',
        pills=[('', '4스테이지 · 15초씩'), ('blue', '매일 00:00 랭킹 갱신'), ('violet', '실수 방어 쉴드')],
        shots=['home', 'play_stroop', 'result'],
    ),
    2: dict(
        accent='#FFB020',
        kicker='4 STAGES · 15 SECONDS EACH',
        l1=('네 가지 두뇌 자극,', 'soft'),
        l2=('정확히 60초', 'ac'),
        sub='초록불 반응 · 색깔 함정 · 순서 기억 · 스피드 암산<br>스테이지가 바뀌어도 타이머는 멈추지 않습니다',
        pills=[('', '순간 반응'), ('amber', '색깔 함정'), ('violet', '순간 기억'), ('blue', '스피드 암산')],
        shots=['play_reflex', 'play_stroop', 'play_math'],
    ),
    3: dict(
        accent='#3EC9F7',
        kicker='BRAIN REPORT · TIER · RANKING',
        l1=('끝나면 바로', 'soft'),
        l2=('두뇌 리포트', 'ac'),
        sub='영역별 점수 · 등급 · 백분위를 한눈에<br>오늘의 랭킹과 결과 카드 공유까지',
        pills=[('blue', '등급 S+ ~ D'), ('', '영역별 분석'), ('violet', '결과 카드 공유')],
        shots=['result', 'share_sheet', 'leaderboard'],
    ),
}


def ms_store(n):
    v = VARIANTS[n]
    pills = ''.join(
        f'<span class="pill {cls}"><span class="dt"></span>{label}</span>' for cls, label in v['pills']
    )
    shots = []
    for i, name in enumerate(v['shots']):
        cls = 'shot mid' if i == 1 else 'shot'
        shots.append(f'<div class="{cls}"><img src="{P}/{name}.png"></div>')
    body = f"""
<div class="row">
  <div class="left">
    <div class="lbrand"><span class="mark2"></span><b>브레인 펄스<em>60</em></b></div>
    <div class="kicker">{v['kicker']}</div>
    <h1><span class="{v['l1'][1]}">{v['l1'][0]}</span><span class="{v['l2'][1]}">{v['l2'][0]}</span></h1>
    <div class="lsub">{v['sub']}</div>
    <div class="pills">{pills}</div>
  </div>
  <div class="shots"><div class="halo2"></div>{''.join(shots)}</div>
</div>"""
    return page(body, MS_CSS, w=1920, h=1080, accent=v['accent'])


JOBS = [
    ('preview_1_home', s1, 636, 1048, 'toss_preview_1_home_636x1048.png'),
    ('preview_2_play', s2, 636, 1048, 'toss_preview_2_play_636x1048.png'),
    ('preview_3_result', s3, 636, 1048, 'toss_preview_3_result_636x1048.png'),
    ('preview_4_share', s4, 636, 1048, 'toss_preview_4_share_636x1048.png'),
    ('preview_wide', wide, 1504, 741, 'toss_preview_wide_1504x741.png'),
    ('ms_store_1', lambda: ms_store(1), 1920, 1080, 'ms_store_1920x1080_1_home.png'),
    ('ms_store_2', lambda: ms_store(2), 1920, 1080, 'ms_store_1920x1080_2_stages.png'),
    ('ms_store_3', lambda: ms_store(3), 1920, 1080, 'ms_store_1920x1080_3_report.png'),
]


def render(name, fn, w, h, out):
    html = fn()
    path = f'{SA}/{name}.html'
    with open(path, 'w', encoding='utf-8') as f:
        f.write(html)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, locale='ko-KR')
        pg = ctx.new_page()
        pg.goto('file://' + path, wait_until='load')
        pg.evaluate("() => document.fonts.ready")
        pg.wait_for_timeout(600)
        tmp = f'{SA}/_raw_{out}'
        pg.screenshot(path=tmp)
        browser.close()
    im = Image.open(tmp).convert('RGB')
    if im.size != (w, h):
        im = im.resize((w, h), Image.LANCZOS)
    im.save(f'{SA}/{out}', optimize=True)
    os.remove(tmp)
    print(out, im.size, im.mode)


if __name__ == '__main__':
    only = sys.argv[1] if len(sys.argv) > 1 else ''
    for job in JOBS:
        if only and only not in job[0]:
            continue
        render(*job)
