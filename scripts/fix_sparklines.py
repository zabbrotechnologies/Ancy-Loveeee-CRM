import re

with open('src/views/DashboardView.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# ------------------------------------------------------------------ #
# KPI 1 sparkline: eqBars -> smooth line chart (green activity line) #
# ------------------------------------------------------------------ #
kpi1_old = r'''          <div className="mt-4">
            <div className="mb-1 flex justify-center text-\[10px\] font-semibold text-\[#7D7D84\]">
              <span>{hasData \? '100%' : '0%'}</span>
            </div>
            <div className="flex h-8 items-end justify-between gap-1">
              \{eqBars\.map\(\(t, i\) => \(
                <span
                  key=\{i\}
                  style=\{\{ animationDelay: `\$\{i \* 22\}ms` \}\}
                  className=\{`animate-bar-rise w-1\.5 rounded-full \$\{
                    !hasData
                      \? 'h-2 bg-black/\[0\.08\]'
                      : t === 1 \|\| t === 2
                      \? 'h-7 bg-\[#2FB872\]'
                      : t === 3
                      \? 'h-7 bg-\[#EF4444\]'
                      : 'h-7 bg-black/\[0\.1\]'
                  \}`\}
                />
              \)\)\}
            </div>
          </div>'''

kpi1_new = '''          <div className="mt-4">
            <div className="mb-1 flex justify-center text-[10px] font-semibold text-[#7D7D84]">
              <span>{hasData ? '100%' : '0%'}</span>
            </div>
            <svg viewBox="0 0 120 32" className="h-8 w-full overflow-visible">
              <defs>
                <linearGradient id="kpi1Grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={hasData ? '#2FB872' : '#000'} stopOpacity={hasData ? 0.18 : 0.06} />
                  <stop offset="100%" stopColor={hasData ? '#2FB872' : '#000'} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d={hasData
                  ? 'M0,28 C10,24 20,8 30,12 C40,16 50,6 60,10 C70,14 80,4 90,8 C100,12 110,20 120,16'
                  : 'M0,28 L120,28'}
                fill="none"
                stroke={hasData ? '#2FB872' : '#0F0F11'}
                strokeOpacity={hasData ? 1 : 0.1}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={hasData
                  ? 'M0,28 C10,24 20,8 30,12 C40,16 50,6 60,10 C70,14 80,4 90,8 C100,12 110,20 120,16 L120,32 L0,32 Z'
                  : 'M0,28 L120,28 L120,32 L0,32 Z'}
                fill="url(#kpi1Grad)"
              />
            </svg>
          </div>'''

# ------------------------------------------------------------------ #
# KPI 2 sparkline: waveHeights bars -> smooth wave line              #
# ------------------------------------------------------------------ #
kpi2_old = r'''          <div className="mt-4">
            <div className="mb-1 flex justify-end pr-6 text-\[10px\] font-semibold text-\[#7D7D84\]">
              <span>\{monthlySales > 0 \? `\$\{collectionRate\}%` : '0%'\}</span>
            </div>
            <div className="flex h-8 items-end justify-between gap-\[2px\]">
              \{waveHeights\.map\(\(h, i\) => \(
                <span
                  key=\{i\}
                  style=\{\{
                    height: monthlySales > 0 \? `\$\{Math\.max\(12, h\)\}%` : '20%',
                    animationDelay: `\$\{i \* 14\}ms`,
                  \}\}
                  className=\{`animate-bar-rise w-1 rounded-full \$\{
                    monthlySales === 0
                      \? 'bg-black/\[0\.08\]'
                      : i > 27
                      \? 'bg-black/\[0\.1\]'
                      : 'bg-\[#2FB872\]'
                  \}`\}
                />
              \)\)\}
            </div>
          </div>'''

kpi2_new = '''          <div className="mt-4">
            <div className="mb-1 flex justify-end pr-6 text-[10px] font-semibold text-[#7D7D84]">
              <span>{monthlySales > 0 ? `${collectionRate}%` : '0%'}</span>
            </div>
            <svg viewBox="0 0 120 32" className="h-8 w-full overflow-visible">
              <defs>
                <linearGradient id="kpi2Grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={monthlySales > 0 ? '#2FB872' : '#000'} stopOpacity={monthlySales > 0 ? 0.18 : 0.06} />
                  <stop offset="100%" stopColor={monthlySales > 0 ? '#2FB872' : '#000'} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d={monthlySales > 0
                  ? 'M0,30 C8,26 16,18 24,14 C32,10 40,4 48,8 C56,12 64,2 72,6 C80,10 88,18 96,14 C104,10 112,20 120,18'
                  : 'M0,28 L120,28'}
                fill="none"
                stroke={monthlySales > 0 ? '#2FB872' : '#0F0F11'}
                strokeOpacity={monthlySales > 0 ? 1 : 0.1}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={monthlySales > 0
                  ? 'M0,30 C8,26 16,18 24,14 C32,10 40,4 48,8 C56,12 64,2 72,6 C80,10 88,18 96,14 C104,10 112,20 120,18 L120,32 L0,32 Z'
                  : 'M0,28 L120,28 L120,32 L0,32 Z'}
                fill="url(#kpi2Grad)"
              />
            </svg>
          </div>'''

# ------------------------------------------------------------------ #
# KPI 3 sparkline: dualTicks bars -> line with one red dip           #
# ------------------------------------------------------------------ #
kpi3_old = r'''          <div className="mt-4">
            <div className="mb-1 flex justify-center pl-10 text-\[10px\] font-semibold text-\[#7D7D84\]">
              <span>\{collectionRate\}%</span>
            </div>
            <div className="flex h-8 items-end justify-between gap-\[3px\]">
              \{dualTicks\.map\(\(h, i\) => \(
                <span
                  key=\{i\}
                  style=\{\{
                    height: completedOrders > 0 \? `\$\{h\}px` : '6px',
                    animationDelay: `\$\{i \* 18\}ms`,
                  \}\}
                  className=\{`animate-bar-rise w-1 rounded-full \$\{
                    completedOrders === 0
                      \? 'bg-black/\[0\.08\]'
                      : i === 3 \|\| i === 11
                      \? 'bg-\[#EF4444\]'
                      : i > 17
                      \? 'bg-black/\[0\.1\]'
                      : 'bg-\[#2FB872\]'
                  \}`\}
                />
              \)\)\}
            </div>
          </div>'''

kpi3_new = '''          <div className="mt-4">
            <div className="mb-1 flex justify-center pl-10 text-[10px] font-semibold text-[#7D7D84]">
              <span>{collectionRate}%</span>
            </div>
            <svg viewBox="0 0 120 32" className="h-8 w-full overflow-visible">
              <defs>
                <linearGradient id="kpi3Grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={completedOrders > 0 ? '#2FB872' : '#000'} stopOpacity={completedOrders > 0 ? 0.18 : 0.06} />
                  <stop offset="100%" stopColor={completedOrders > 0 ? '#2FB872' : '#000'} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d={completedOrders > 0
                  ? 'M0,20 C12,16 20,10 32,14 C40,18 44,26 52,20 C60,14 70,6 80,10 C92,14 104,8 120,12'
                  : 'M0,28 L120,28'}
                fill="none"
                stroke={completedOrders > 0 ? '#2FB872' : '#0F0F11'}
                strokeOpacity={completedOrders > 0 ? 1 : 0.1}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={completedOrders > 0
                  ? 'M0,20 C12,16 20,10 32,14 C40,18 44,26 52,20 C60,14 70,6 80,10 C92,14 104,8 120,12 L120,32 L0,32 Z'
                  : 'M0,28 L120,28 L120,32 L0,32 Z'}
                fill="url(#kpi3Grad)"
              />
            </svg>
          </div>'''

# ------------------------------------------------------------------ #
# KPI 4 sparkline: dot grid -> smooth orange line (balance/risk)     #
# ------------------------------------------------------------------ #
kpi4_old = r'''          <div className="mt-4">
            <div className="mb-1 flex justify-center text-\[10px\] font-semibold text-\[#7D7D84\]">
              <span>\{lowStockCount\} low stock</span>
            </div>
            <div className="grid grid-cols-16 gap-1">
              \{Array\.from\(\{ length: 64 \}\)\.map\(\(_, idx\) => \{
                const col = idx % 16;
                const row = Math\.floor\(idx / 16\);
                const active = \(col \+ row\) % 3 !== 0;
                const dotColor =
                  !hasData \|\| !active
                    \? 'bg-black/\[0\.08\]'
                    : col < 6
                    \? 'bg-\[#2FB872\]'
                    : col < 11
                    \? 'bg-\[#F5B841\]'
                    : 'bg-\[#F0643C\]';
                return <span key=\{idx\} className=\{`h-1 w-1 rounded-full \$\{dotColor\}`\} />;
              \}\)\}
            </div>
          </div>'''

kpi4_new = '''          <div className="mt-4">
            <div className="mb-1 flex justify-center text-[10px] font-semibold text-[#7D7D84]">
              <span>{lowStockCount} low stock</span>
            </div>
            <svg viewBox="0 0 120 32" className="h-8 w-full overflow-visible">
              <defs>
                <linearGradient id="kpi4Grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={hasData ? '#F0643C' : '#000'} stopOpacity={hasData ? 0.18 : 0.06} />
                  <stop offset="100%" stopColor={hasData ? '#F0643C' : '#000'} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d={hasData
                  ? 'M0,28 C10,24 20,20 30,16 C40,12 50,8 60,12 C70,16 80,10 90,14 C100,18 110,10 120,8'
                  : 'M0,28 L120,28'}
                fill="none"
                stroke={hasData ? '#F0643C' : '#0F0F11'}
                strokeOpacity={hasData ? 1 : 0.1}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={hasData
                  ? 'M0,28 C10,24 20,20 30,16 C40,12 50,8 60,12 C70,16 80,10 90,14 C100,18 110,10 120,8 L120,32 L0,32 Z'
                  : 'M0,28 L120,28 L120,32 L0,32 Z'}
                fill="url(#kpi4Grad)"
              />
            </svg>
          </div>'''

changes = 0
for old_pat, new_str in [(kpi1_old, kpi1_new), (kpi2_old, kpi2_new), (kpi3_old, kpi3_new), (kpi4_old, kpi4_new)]:
    new_content = re.sub(old_pat, new_str, content, count=1, flags=re.DOTALL)
    if new_content != content:
        content = new_content
        changes += 1
        print(f'Replaced KPI sparkline {changes}')
    else:
        print(f'WARNING: KPI sparkline {changes+1} pattern not matched')

with open('src/views/DashboardView.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print(f'DashboardView.tsx updated with {changes} sparkline replacements')
