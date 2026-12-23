.action{ $day := now }
.action{ $name := base .hPath }
.action{ if regexMatch "^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]$" $name }
.action{ $day = parseTime $name }
.action{ end }
.action{ $last := parseTime (printf "%04d-12-31" $day.Year) }
.action{ $newYear := $last.AddDate 0 0 1 }
.action{ $elapsed := sub $day.YearDay 1 }
.action{ $left := sub $last.YearDay $elapsed }
{{{row

**.action{ $day.Format "1 月 2 日" }**　·　星期.action{ WeekdayCN $day }　·　第 .action{ ISOWeek $day } 周

{: style="flex:0 1 auto; width:auto; max-width:100%; margin:0 auto 0 0; padding:0; color:var(--b3-theme-on-surface); font-size:0.9em; letter-spacing:0.02em;"}

距 .action{ $newYear.Year } 年元旦还有 **.action{ $left } 天**

{: style="flex:0 1 auto; width:auto; max-width:100%; margin:0; padding:0.25em 0.95em; font-size:0.92em; border-radius:1.3em; background:linear-gradient(105deg,rgba(255,205,79,0.28),rgba(255,129,116,0.22)); color:color-mix(in srgb,var(--b3-theme-on-background) 54%,#ef522f);"}

}}}

{: custom-dj-section="year" style="display:flex; flex-direction:row; flex-wrap:wrap; align-items:center; gap:0.5em 1em; border:0; border-radius:0; margin:0 0 1.15em; padding:0 0 0.9em; background:linear-gradient(90deg,#48b9aa,#80cc93 42%,#ffc55b 78%,#ff907c) left bottom / calc(100% * .action{ $elapsed } / .action{ $last.YearDay }) 4px no-repeat,linear-gradient(rgba(118,160,172,0.17),rgba(118,160,172,0.17)) left bottom / 100% 4px no-repeat;"}

{{{row

### 今日重点

{: style="font-size:1.1em; font-weight:600; color:color-mix(in srgb,var(--b3-theme-on-background) 45%,#00a582); letter-spacing:0.055em; margin:0 0 0.38em;"}

- [ ] 　
- [ ] 　
- [ ] 　

}}}

{: custom-dj-section="focus" style="background:radial-gradient(circle at calc(100% - 2.05em) 1.8em,#ffc544 0.56em,transparent 0.61em),radial-gradient(circle at calc(100% - 2.05em) 1.8em,rgba(255,210,91,0.29) 0.96em,transparent 1.01em),linear-gradient(110deg,rgba(64,211,166,0.17),rgba(172,223,115,0.11)); border:0; border-radius:13px; padding:0.9em 1.2em; margin:0 0 1.15em; color:var(--b3-theme-on-background);"}

{{{row

### 今日随记

{: style="font-size:1.1em; font-weight:600; color:color-mix(in srgb,var(--b3-theme-on-background) 45%,#268fda); letter-spacing:0.055em; margin:0;"}

工作　·　生活　·　灵感

{: style="font-size:0.82em; color:color-mix(in srgb,var(--b3-theme-on-background) 52%,#459ed2); letter-spacing:0.06em; margin:0.1em 0 0.6em;"}

- 　

}}}

{: custom-dj-section="timeline" style="background:radial-gradient(circle at calc(100% - 2.95em) 1.92em,#8ecff6 0.43em,transparent 0.48em),radial-gradient(circle at calc(100% - 2.35em) 1.65em,#8ecff6 0.69em,transparent 0.74em),radial-gradient(circle at calc(100% - 1.63em) 1.84em,#8ecff6 0.51em,transparent 0.56em),linear-gradient(#8ecff6,#8ecff6) right 1.63em top 1.92em / 1.32em 0.43em no-repeat,linear-gradient(115deg,rgba(81,180,252,0.13),rgba(103,167,252,0.055)); border:0; border-radius:13px; padding:0.9em 1.2em; margin:0 0 1.15em; color:var(--b3-theme-on-background);"}

{{{row

### 今日回顾

{: style="font-size:1.1em; font-weight:600; color:color-mix(in srgb,var(--b3-theme-on-background) 45%,#f17436); letter-spacing:0.055em; margin:0 0 0.38em;"}

**想记住的一个瞬间**

{: style="font-size:0.86em; color:color-mix(in srgb,var(--b3-theme-on-background) 55%,#d8804c); margin:0;"}

　

**明天先做的一件事**

{: style="font-size:0.86em; color:color-mix(in srgb,var(--b3-theme-on-background) 55%,#d8804c); margin:0.55em 0 0; padding-top:0.65em; border-top:1px solid rgba(223,146,87,0.26);"}

　

}}}

{: custom-dj-section="reflection" style="background:radial-gradient(circle at calc(100% - 2.05em) 1.8em,#ffdc65 0.22em,transparent 0.27em),radial-gradient(circle at calc(100% - 2.05em) 1.35em,#ff947e 0.33em,transparent 0.38em),radial-gradient(circle at calc(100% - 2.48em) 1.66em,#ff947e 0.33em,transparent 0.38em),radial-gradient(circle at calc(100% - 1.62em) 1.66em,#ff947e 0.33em,transparent 0.38em),radial-gradient(circle at calc(100% - 2.31em) 2.16em,#ff947e 0.33em,transparent 0.38em),radial-gradient(circle at calc(100% - 1.79em) 2.16em,#ff947e 0.33em,transparent 0.38em),linear-gradient(110deg,rgba(255,190,88,0.17),rgba(255,142,122,0.11)); border:0; border-radius:13px; padding:0.9em 1.2em; margin:0; color:var(--b3-theme-on-background);"}
