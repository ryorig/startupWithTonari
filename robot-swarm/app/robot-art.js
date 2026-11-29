// =====================================================================
//  ロボットの絵 (真上から見たキャタピラ車両)
//  呼ぶ前に ctx を ロボット中心へ translate し、前方が −y になるよう rotate しておく。
//  R = 半長さ (px)。
//  デザイン: 黒い車体 + 号機色の縁取り、左右の履帯は細く控えめに、
//            前方は号機色の矢印 (進行方向がひと目でわかる)、号機番号は車体の中に白で。
// =====================================================================
(function (root) {
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  function drawTank(ctx, R, color, o = {}) {
    const L = R * 2, W = R * 1.65, tw = W * 0.2, gap = W * 0.04;
    const bw = W - (tw + gap) * 2;              // 車体の幅
    const phase = o.phase || 0;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha = o.alpha;

    if (o.ghost) {                               // 1つ前の位置: 輪郭だけ
      ctx.setLineDash([3, 3]); ctx.strokeStyle = color; ctx.lineWidth = 1.5;
      rr(ctx, -W / 2, -R, W, L, R * 0.3); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(0, -R * 0.62); ctx.lineTo(R * 0.32, -R * 0.2); ctx.lineTo(-R * 0.32, -R * 0.2); ctx.closePath(); ctx.fill();
      ctx.restore(); return;
    }

    // 影
    ctx.shadowColor = '#000000a0'; ctx.shadowBlur = R * 0.5; ctx.shadowOffsetY = R * 0.15;
    rr(ctx, -W / 2, -R, W, L, R * 0.3); ctx.fillStyle = '#0d0e10'; ctx.fill();
    ctx.shadowColor = 'transparent';

    // 履帯 (左右)
    for (const sx of [-1, 1]) {
      const x = sx * (W / 2 - tw / 2);
      rr(ctx, x - tw / 2, -R, tw, L, tw * 0.5); ctx.fillStyle = '#2a2c31'; ctx.fill();
      ctx.save(); rr(ctx, x - tw / 2, -R, tw, L, tw * 0.5); ctx.clip();
      const pitch = Math.max(2.5, R * 0.18), off = (phase * pitch) % pitch;
      ctx.strokeStyle = '#3d4047'; ctx.lineWidth = 1;
      for (let y = -R - pitch + off; y < R + pitch; y += pitch) { ctx.beginPath(); ctx.moveTo(x - tw / 2, y); ctx.lineTo(x + tw / 2, y); ctx.stroke(); }
      ctx.restore();
    }

    // 車体
    rr(ctx, -bw / 2, -R * 0.92, bw, L * 0.92, R * 0.22);
    ctx.fillStyle = '#1b1c20'; ctx.fill();
    ctx.lineWidth = Math.max(1.5, R * 0.1); ctx.strokeStyle = color; ctx.stroke();

    // 前方の矢印 (号機色)
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -R * 0.8); ctx.lineTo(bw * 0.38, -R * 0.4); ctx.lineTo(-bw * 0.38, -R * 0.4);
    ctx.closePath(); ctx.fill();

    // 号機番号
    if (o.label) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.max(9, R * 0.56)}px "DIN Alternate","Hiragino Sans",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.save(); ctx.rotate(-(o.heading || 0));   // 数字は常に正立
      ctx.fillText(o.label, 0, R * 0.22); ctx.restore();
    }

    // 選択中
    if (o.selected) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(0, 0, R * 1.45, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
  }

  // 号機名などのラベル (角丸の札)
  function drawBadge(ctx, x, y, text, color) {
    ctx.save(); ctx.font = '700 12px "DIN Alternate","Hiragino Sans",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = Math.max(20, ctx.measureText(text).width + 12);
    ctx.fillStyle = '#111214e6'; ctx.strokeStyle = color; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - 10, w, 20, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText(text, x, y + 1); ctx.restore();
  }

  // フィールドの地 (無地)
  function drawFieldBg(ctx, x, y, w, h) { ctx.fillStyle = '#16171a'; ctx.fillRect(x, y, w, h); }

  root.drawTank = drawTank; root.drawBadge = drawBadge; root.drawFieldBg = drawFieldBg;
})(window);
