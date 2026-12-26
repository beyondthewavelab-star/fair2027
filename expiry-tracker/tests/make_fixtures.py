"""產生測試用的 Excel（全為虛構資料）。用法：make_fixtures.py <輸出資料夾>"""
import sys, os, datetime as dt
from openpyxl import Workbook
from openpyxl.utils.datetime import CALENDAR_MAC_1904
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
D = dt.date
H = ['項目', '類型', '負責人', '到期日', '提前提醒天數']

def save(name, rows, fmt=None, epoch=None, edit=None):
    wb = Workbook(); ws = wb.active
    if epoch: wb.epoch = epoch
    for r in rows: ws.append(r)
    for row in ws.iter_rows():
        for c in row:
            if isinstance(c.value, dt.date): c.number_format = fmt or 'yyyy-mm-dd'
    if edit: edit(wb, ws)
    wb.save(os.path.join(out, name))

save('cases.xlsx', [H] + [[f'案例{i}', '合約', '甲', d, n] for i, (d, n) in enumerate([
    (D(2026,12,25),30),(D(2026,12,26),0),(D(2027,1,25),30),(D(2027,1,26),30),
    (D(2027,3,26),30),(D(2027,3,27),30),(D(2027,2,24),60),(D(2027,4,25),120)], 1)])
save('dates.xlsx', [H] + [['x','t','甲',v,30] for v in (D(2027,1,25),'2027-01-25','2027/1/25','116/1/25','民國116年1月25日')])
save('roc_format.xlsx', [H, ['x','t','甲',D(2027,1,25),30]], fmt='[$-404]e/m/d')
save('d1904.xlsx', [H, ['x','t','甲',D(2027,1,25),30]], epoch=CALENDAR_MAC_1904)
save('reorder.xlsx', [['備註','到期日','負責人','項目','提前提醒天數','類型'], ['忽略我',D(2027,1,25),'甲','租約',10,'合約']])
save('missing.xlsx', [['項目','類型','負責人','提前提醒天數'], ['x','t','甲',30]])
save('baddates.xlsx', [H] + [['x','t','甲',v,30] for v in ('2027-02-30','01/02/2027',None,46412,D(2027,1,25))])
save('allbad.xlsx', [H, ['x','t','甲',None,30]])
save('leads.xlsx', [H] + [['x','t','甲',D(2027,1,25),v] for v in (None,-5,'abc',1.5)])
save('blanks.xlsx', [['114 年度清單'], H, ['  租約 ',' 合約 ',' 甲 ',D(2027,1,25),30], [None]*5, ['  '], ['保險','保單','甲',D(2027,1,26),30]])
save('header.xlsx', [H]); save('empty.xlsx', [])
save('xss.xlsx', [H, ['<script>window.pwned=1</script><img src=x onerror=window.pwned=1>','<b>t</b>','<i>甲</i>',D(2026,12,25),30]])
save('big.xlsx', [H] + [[f'項目{i}',f'類型{i%7}',f'人員{i%40}',D(2026,11,1)+dt.timedelta(i%300),30] for i in range(2000)])
E = H + ['Email', '狀態']
save('mail.xlsx', [E, ['A & B #1\n第二行?=%','合約','甲',D(2026,12,25),30,'a@example.com',None], ['保險','保單','甲',D(2027,1,1),30,'a@example.com','處理中'],
    ['憑證','憑證','乙',D(2027,1,2),30,'bad?bcc=x@example.com',None], ['遠期','合約','丙',D(2027,6,1),30,'c@example.com',None],
    ['無主','合約',None,D(2026,12,20),30,None,None], ['辦完','合約','丁',D(2026,12,1),30,None,'完成']])
save('long.xlsx', [H] + [[f'一個名稱頗長的合約項目第{i}號','合約','甲',D(2026,12,25),30] for i in range(40)])
def merge(wb, ws): ws.merge_cells('C2:C3')
save('merged.xlsx', [H, ['a','t','甲',D(2027,1,25),30], ['b','t',None,D(2027,1,25),30], ['c','t',None,D(2027,1,25),30]], edit=merge)
def hidden(wb, ws):
    ws.sheet_state = 'hidden'; w = wb.create_sheet('正式'); w.append(H); w.append(['可見','t','甲',D(2027,1,25),30]); wb.active = 1
save('hidden.xlsx', [H, ['隱藏','t','甲',D(2027,1,25),30]], edit=hidden)
open(os.path.join(out,'old.xls'),'wb').write(bytes.fromhex('D0CF11E0A1B11AE1') + b'\0'*600)
good = open(os.path.join(out,'cases.xlsx'),'rb').read()
open(os.path.join(out,'truncated.xlsx'),'wb').write(good[:len(good)//2])
bad = bytearray(good); bad[60:len(bad)-1500] = b'\x55'*(len(bad)-1560)
open(os.path.join(out,'corrupt.xlsx'),'wb').write(bad)
open(os.path.join(out,'text.xlsx'),'w').write('not excel')
