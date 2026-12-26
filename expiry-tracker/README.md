# 到期追蹤

雙擊 `index.html` 就能使用，不必安裝，離線可用。資料只在瀏覽器分頁中處理，不會上傳，也不會儲存。

1. 按「下載範本」取得 Excel 格式，填好後按「匯入 Excel」。
2. 「清單」看已逾期、30 天內、90 天內（31 到 90 天）的項目。
3. 「提醒信」依負責人產生草稿，可修改、複製或用郵件軟體開啟。
4. 「月報」選年月後，可複製或列印成 PDF。

必填欄位是「項目」和「到期日」。其餘欄位的規則寫在範本的「填寫說明」工作表。

**請勿把真實資料的 Excel 放進這個 repo。**

## 測試

需要 Python 的 `openpyxl` 和 Node.js 的 `playwright`：

```
python3 tests/make_fixtures.py /tmp/expiry-fixtures
node tests/run.js /tmp/expiry-fixtures
```
