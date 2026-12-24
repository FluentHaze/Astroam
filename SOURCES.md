# 数据与资产来源

核验日期：太阳系数据与贴图 2026-10-27；真实星空目录 2026-12-24。当前为教学探索工具，星图不保证实际肉眼可见性。

| 类别           | 来源与版本                                                                                                   | 用途与说明                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| 天文计算       | [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy)                                          | MIT；浏览器本地计算，使用 HelioVector 获取日心 J2000 赤道坐标，距离 AU                         |
| API 与坐标说明 | [JavaScript / TypeScript 官方文档](https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md) | 计算接口、参考系与时间输入依据                                                                 |
| 行星物理参数   | [NASA JPL Planetary Physical Parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html)                     | 平均半径；展示值适度取整。公转周期为近似恒星周期，只用于参考轨迹采样与科普展示，不参与位置计算 |
| 科普简介       | [NASA Solar System Exploration](https://science.nasa.gov/solar-system/)                                      | 中文简介为项目自行概述，不复制原文                                                             |
| 太阳           | [NASA Sun Facts](https://science.nasa.gov/sun/facts/)                                                        | 太阳资料；半径采用常用名义值 695700 km                                                         |
| 月亮           | [NASA Moon Facts](https://science.nasa.gov/moon/facts/)                                                      | 月球资料、约 27.3 天公转与约 29.5 天月相周期                                                   |
| 球体纹理       | [Solar System Scope](https://www.solarsystemscope.com/textures/) · CC BY 4.0                                 | 十个 2048×1024 表面贴图；经公开署名镜像下载后转为 WebP                                         |
| 档案缩略图     | `src/components/BodyPreview.tsx`                                                                             | 使用与场景相同的贴图与球体组件；固定预览光照，不代表当前相位                                   |
| 背景星空与银河 | `src/scene/Starfield.tsx`                                                                                    | 原创程序化银河与确定性星点，包含冷暖色、亮度层次和暗尘带；不对应真实星表或观测方位             |
| 图标           | Lucide React 0.468.0                                                                                         | ISC，按需引用                                                                                  |

项目不依赖付费 API、在线纹理服务、天气接口或账号系统。开源软件的许可随依赖包保留；正式对外分发前仍需生成包含所有间接依赖的完整第三方归属清单。真实星空使用下述本地星表和手动/设备经纬度（默认武汉参考点）。纹理属于基于影像与地图制作的美术资产，含调色与缺失区域补全，并非实时影像。

贴图逐文件清单、尺寸、体积、原始与转换后 SHA-256 见 `public/textures/manifest.json`；随资源分发的署名和修改说明见 `public/textures/ATTRIBUTION.md`。十个表面贴图取自 [Sanghel 公开镜像](https://github.com/Sanghel/solar-system-3d/tree/develop/public/textures)，云层、法线和星环取自 [Qt 官方镜像](https://github.com/qt/qt3d/tree/dev/tests/manual/planets-qml/images/solarsystemscope)。[Qt 的归属说明](https://doc.qt.io/qt-6/qt3d-attribution-solar-system-scope.html)明确记录这批资源的来源与 CC BY 4.0 授权。未复制镜像仓库中的程序代码。

## 真实星空星表

- 恒星：[NASA HEASARC BSC5P](https://heasarc.gsfc.nasa.gov/W3Browse/all/bsc5p.html)，来源为 Hoffleit & Warren 的 Bright Star Catalogue, 5th Edition (Preliminary)，[CDS VizieR V/50](https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50) 提供原目录。实际使用 [HEASARC TDAT 公共数据](https://heasarc.gsfc.nasa.gov/FTP/heasarc/dbase/tdat_files/heasarc_bsc5p.tdat.gz)（2026-12-24 下载，SHA-256 `122628cde2d8bedf7e16ddf5f888167ac58c04b5592d6155408ce297f3073931`）。仅保留 HR 编号、J2000 赤经赤纬、V 星等与 Bayer/Flamsteed 名称；选取 V≤4.8 和星群连线成员共 1268 条，排除 HEASARC 指明的 14 个非恒星 HR 编号，并删除无坐标或星等记录。非完整恒星目录，不适合高精度测量。
- 星系：[NASA HEASARC Messier Catalogue](https://heasarc.gsfc.nasa.gov/w3browse/all/messier.html) 的 [TDAT 公共数据](https://heasarc.gsfc.nasa.gov/FTP/heasarc/dbase/tdat_files/heasarc_messier.tdat.gz)（SHA-256 `baab27aa9877af1e57ad73affa106a91a2bec329fc20fed98e97e7231e9d56dc`）。选取 M31、M33、M51、M81、M82、M101、M104 七个星系，记录 J2000 赤经赤纬、视星等和 NGC 编号；不将其他 Messier 星云或星团误称为星系。目录星等与不同测量来源可能略有差异，应用明确采用 HEASARC 星等。
- 星系距离：NASA Science [Hubble Messier Catalog](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/) 各对象公开资料（约数；每个对象档案内链接其独立来源）。距离不用于星图投影。
- 生成脚本：`python3 scripts/generate-sky-data.py <bsc5p.tdat.gz> <messier.tdat.gz>`，生成 `src/data/sky-stars.json` 和 `src/data/sky-galaxies.json`。使用项目 Prettier 格式化生成文件后可复现当前目录。没有运行时网络请求。
- 星空位置：Astronomy Engine `Rotation_EQJ_HOR` 将固定 J2000 赤道向量转换为当地水平向量，`HorizonFromVector`（不使用折射修正）计算北起顺时针方位角和几何地平高度。以共享 UTC 模拟时刻、观测经纬度及零海拔计算，更新时间取整到分钟。未计算恒星自行、视差、光行差、大气折射、地形、日光、月光或气象因素。星座连线使用项目自定义简化星群轮廓的球面大圆插值，非 IAU 官方边界；天球角距离投影不是三维宇宙距离比例。
