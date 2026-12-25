# 收發文與申購單歸檔系統（離線版）
純前端靜態網站，資料存本機 IndexedDB，不上傳。
部署：push 至 GitHub repo，Settings → Pages → Deploy from branch（main / root）。
日常：新資料拖入三大區→人工核對→確認登記並下載改名檔；舊資料夾用「舊資料整理」乾跑預覽後原地歸檔。
備份：每月匯出 Excel 彙報時同步下載 JSON 全站備份，存到安全位置。
