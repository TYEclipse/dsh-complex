# CHANGELOG · dsh-complex

> 版本口径：patch 修 bug/补测试｜minor 新增用户可见功能｜major 破坏性变更。安装：`dsh plugin --profile web add github:TYEclipse/dsh-complex`

## [0.5.1] — 2026-12-02
### Patch · R117
- 补测试与 oracle 锚点：`Γ(172)` 溢出时**不给 `gamma` 但精确阶乘串仍在**（171! 共 310 位，位数由 oracle 的 G 区打印）——这条契约之前只写在现象里、没人断言，安装副本探针当轮把它抓出来（探针规格先写成「factorial 也必须缺席」，与实现相反；错的是规格，不是包）。
- `test/oracle/anchors.py` 的阶乘区补到 172 并打印位数；`verify-logs/probes/dsh-complex.json` 的 overflow 用例改为只断言 `gamma` 缺席。

## [0.5.0] — 2026-12-02
### Minor · R117（维护轮换：距上次功能版 21 天，最久未发功能版）
- **新工具 `complex_gamma`（第九个工具）**：复数伽马函数 `Γ(z)`（Lanczos g=7/n=9，约 15 位精度）——给出 `Γ(z)` 与 `|Γ|`、`arg Γ`；`log Γ(z)` **只在 Re z > 0 时给出**（其他区域主值 log Γ 依赖分支，宁可缺席也不编）；z 为正整数时给出**精确整数阶乘字符串**（BigInt，(n−1)!，171 以内可直接核对的 300+ 位整数）；以及实测的函数方程残差 `|Γ(z+1) − zΓ(z)| / |Γ(z+1)|`（约 1e-15，双精度地板）。
- **三个边界报成事实而不是数字**：① 非正整数（0、−1、−2…）是**单极点** → `pole: true`、**不给 `gamma`/`logGamma`/`factorial` 字段**；② 超出双精度范围 → `overflow: true`、不给 `gamma`，但 `logGamma` 仍有限（Γ(172) 溢出而 log Γ = 711.71 是有效信息）；③ 趋零 → `underflow: true`，`gamma` 是真实的 0 而不是 1e-310 尘埃。`−1 + 0.001i` **不是**极点——只有实轴上的非正整数才是。
- **Re z ≤ 0 走反射公式** `Γ(z) = π/(sin πz · Γ(1−z))`（`reflected: true`），与 `logGamma` 缺席的理由一起写进 `note`。
- **期望值出处**：`test/oracle/anchors.py` 新增 G 区——参考实现是**带参数归约的 Stirling/Bernoulli 渐近级数**（与插件的 Lanczos 有理逼近是两条独立路径），并对实数参数与 CPython 的 `math.gamma` / `math.lgamma` 对拍；`--check` 断言函数方程 `Γ(z+1) = zΓ(z)`、反射恒等式 `Γ(z)Γ(1−z) = π/sin(πz)`、`Γ(1/2)² = π`、`|Γ(1+i)|² = π/sinh(π)`、`Γ(n) = (n−1)!`，并确认 `math.gamma` 在 0/−1/−2/−10 处确实拒绝。
- **当轮自查修掉一个真缺陷**：输出清洗沿用 `cleanValue`（按 `10^places` 缩放取整）会把 Γ(171) ≈ 7.26e306 **溢出成 Infinity**，于是「有限的大数」与「溢出标志」在输出上变得一样——新增 `cleanGammaValue`/`formatGammaRect`，超出可安全缩放窗口的量按原样输出。
- 测试 **235 → 257**（新增 `test/gamma.test.ts` 22 条：实数/复数/反射三组取值、极点、近极点、溢出、下溢、残差、渲染、无损 JSON），覆盖率 **94.39% → 94.75%**（基线棘轮上调）。
- 文档同步：README 中英双语（工具表 + 伽马示例 + 约定）、`src/index.ts`/`src/tools.ts` 头部工具数与清单（Seven → Nine）、`package.json` 描述与 topics（`gamma-function` / `special-functions` / `factorial`）。

## [0.4.0] — 2026-11-12
### Minor · R97（维护轮换：距上次功能版 21 天，最久未发功能版）
- **新工具 `complex_mobius`（第八个工具）**：莫比乌斯（分式线性）变换 `M(z) = (a z + b)/(c z + d)`，系数为任意复数字符串。
  - `apply`：映射一个点，给出 `w`（含模与辐角）与导数 `w' = (ad − bc)/(c z + d)²`。
  - `inverse`：由像点 `w` 反求原像 `(d w − b)/(a − c w)`。
  - `fixed_points`：解 `z = M(z)`，即 `c z² + (d − a) z − b = 0`——判别式非零给两个点、为零给一个 **重数 2** 的点；`c = 0` 家族按定义给「一个点（a ≠ d）」「处处不动（恒等）」「无有限不动点（平移）」。
  - `compose`：给出 `M ∘ N` 的四个系数（**先作用 N**）与其行列式（= det M · det N）。
- **三个坑如实报，不糊过去**：① `z = −d/c` 是极点 —— `atPole: true` 且**不给 `w` 字段**（不是给个巨大的数）；② `ad − bc = 0` 表示映射退化 —— `degenerate: true` + `constant`（所有点映到同一值）+ 不给 `w`；③ 退化时不动点方程会把极点当**多余根**解出来 —— 该根列进 `excludedFixedPoints` 并注明「映射在那里无定义」，不静默当成不动点。
- **期望值出处**：`test/oracle/anchors.py` 新增 F 区（CPython 复数算术独立实现）——逐条打印每个断言的 `w`、导数、模、辐角、不动点（每根回代验证 `M(root) = root`）、复合系数；`--check` 断言 `root 是不动点`、`M(preimage) = w`、`det(M∘N) = det M · det N`、`(M∘N)(z) = M(N(z))`，并**显式走过极点/退化点**（退化例的不动点根恰是极点，oracle 因此打印「excluded」而不是除零崩溃）。
- 测试 **207 → 235**（新增 `test/mobius.test.ts` 28 条：四个操作、极点、退化、二重不动点、恒等/平移、校验错误、渲染文本）；覆盖率 **94.20% → 94.39%**（基线棘轮上调）。
- 文档同步：README 中英双语（工具表 + 示例 + 约定）、`package.json` 描述与 topics（`mobius-transformation` / `fractional-linear` / `conformal-mapping`）、安装钉版本示例更新到 `#v0.4.0`。

## [0.3.0] — 2026-10-23
### Minor · R77
- **新工具 `complex_poly`（第七个工具）**：复系数多项式，系数按最高次在前（`["1","0","-1"]` 即 z² − 1）。
  - `evaluate`：Horner 法给出 `p(z)` 与 `p'(z)`（导数系数解析求导），与其它工具同一套 10 位小数输出边界。
  - `roots`：Durand–Kerner（Weierstrass）迭代求全部根，次数 1–12。每个根附**回代残差** `|p(z)|`；相邻结果按相对距离（1e-6）归并，`(z − 1)²` 只报一次并标 `multiplicity: 2`，而不是给出两个几乎相同的数；`converged` 是真实步长判据的结果，未达容差时如实标 `false` 并提示「按估计值看」。
  - 边界口径：全零系数、非零常数（无根）、次数超限、某个系数不可解析（按 `coefficient[i]` 点名）、`evaluate` 缺 `z` 一律 `valid: false` + 原因；前导零系数自动裁掉并在 `note` 里说明实际次数。
- **期望值出处**：`test/oracle/anchors.py` 新增 E 区——求值走**直接幂和**（实现走 Horner，路径不同）、根用闭式（单位根公式、二次公式、已知整数根展开式）并逐根回代 + 韦达和/积不变量；`--check` 全绿。测试 181 → 207 条、覆盖率 92.72% → 94.20%（基线棘轮上调）。
- **无损 JSON 口径统一**：测试助手改为共享模板 `test/helpers/lossless-json.ts` 的 `assertLossless`（undefined 活键 + `-0` + 非有限数），`tools.test.ts` 的本地实现删除（17 处调用点切换）。

## [0.2.0] — 2026-10-05
### Minor · R60
- [自主进化] R60 新增 complex_quadratic + 复幂 pow + 6 个反函数（含分支切割修正）

## [0.2.0] — 2026-10-05
### Minor · R60（维护轮换：距上次功能版 27 天，最久未发功能版）
- **新工具 `complex_quadratic`**：求复系数二次方程 `a z² + b z + c = 0`——判别式、两根（主平方根那支在前）、韦达不变量 −b/a 与 c/a、每根回代残差 `|a z² + b z + c|`；a = 0 退化为一次方程，a = b = 0 时如实报「任意复数皆解 / 无解」，不编造根。
- **`complex_calc` 新增 `pow`**：任意复幂 `a^b = exp(b·log a)`（两个操作数都可为复数）——`i^i` = 0.2078795764、`2^(1+i)` = 1.5384778027+1.2779225526i、`(-1)^0.5` = i；`0^(正实数)` = 0，`0^0` 与 `0^(非正实数)` 诚实报错。
- **`complex_functions` 新增 6 个反函数**：`asin` / `acos` / `atan` / `asinh` / `acosh` / `atanh`，分支约定严格对齐 CPython `cmath`（C99），并在结果 note 中标注各自的切割位置。
- **修复分支切割上的静默错误**：朴素的「主平方根恒等式」在实轴 |x| > 1、虚轴 |y| > 1 的切割上会返回**共轭值**（实测 `asin(2)` 曾给 −1.3169578969i，正确为 +1.3169578969i；`atanh(2)`、`atan(±2i)`、`asinh(±2i)` 同型）——切割处改用显式 C99 延拓，并用覆盖四条切割的网格逐一与 `cmath` 对齐。
- **`complex_calc` 的 `power`（整数幂）与所有既有工具保持兼容**（旧锚点未回归）。
- oracle 随仓提交：`test/oracle/anchors.py`（取代原先指向 `/tmp` 的临时脚本；A 旧锚点 / B 反函数与切割 / C 复幂 / D 二次方程四区，`--check` 自校验）；测试 123 → 181，覆盖率基线 88.60% → 92.72%。

## [0.1.3] — 2026-09-11
### Patch · R31
- [自主进化] 接入版本与覆盖率门禁（工具链）

## [0.1.2] — 2026-09-11
### Patch · R31
- [自主进化] 接入版本与覆盖率门禁（工具链）

## [0.1.1] — 2026-09-11
### Patch · R31
- [自主进化] 接入版本与覆盖率门禁（工具链）

