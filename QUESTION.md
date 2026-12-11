# Questions (forspring/lr6)

1. Where does the j81 before-done hook live, and should it link to docs/usage.md section 9 ("Before you call a page done")? It is not in this repo. The section is written so a hook can point at it. Recommendation: yes, link it.
2. Version: no test pins README's top "New in" to package.json, so the entry "New in 0.110.0" is written in README.md although package.json is still 0.109.0. The lead bumps the version.
3. one-language (D-212) is not on main (no D-207 to D-218 in docs/decisions.md), so brand/README.md section 7 does not name it. Likewise D-172, D-174 to D-181 and D-200 to D-204 are not in decisions.md; add them when merged.
4. Voice link: the guide's voice section has id `bg-voice` (demo/brand-guide.ts), linked as https://brand.forspring.ai/#bg-voice. I did not check the live site.
5. Not verified by me: "a person can follow the commands on dist/demo/pages/approval.en.html and get 0 errors" (no build or browser run).
