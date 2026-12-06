import asyncio,json,os,sqlite3,uuid
from datetime import datetime,timedelta,timezone
pass
from sellbird.state import StateManager
async def main():
  st=StateManager(); await st.init_db(); return st.db_path
db=asyncio.run(main()); print(db)
c=sqlite3.connect(db); now=datetime.now(timezone.utc).replace(tzinfo=None)
T=lambda m:(now-timedelta(minutes=m)).strftime('%Y-%m-%d %H:%M:%S')
for t in ['outbox','conversations','observations','prospects','companies','campaigns','signal_codes']: c.execute(f'delete from {t}')
c.execute("insert into signal_codes(code,label,description,category,status) values('NO_ONLINE_BOOKING','No online booking','Customers have to phone to book','fit','confirmed')")
c.execute("insert into signal_codes(code,label,description,category,status) values('TECH_STACK','Website built with','What the site runs on','fit','confirmed')")
cos=[('Little Fern Café','littlefern.example','Café','Newtown','Grinder & Co','Mia','Hart','Owner','Old Wix site, menu is a PDF','Wix (2017 template)'),
 ('Salon Rosa','salonrosa.example','Hair salon','Surry Hills','','Priya','Das','Owner','Bookings by phone only, no prices online','Squarespace'),
 ('Bean There Espresso','beanthere.example','Café','Glebe','','Tom','Reyes','Manager','No menu on the site, Instagram only','Single-page HTML'),
 ('Shear Joy Studio','shearjoy.example','Hair salon','Marrickville','','Lena','Okafor','Owner','Site breaks on phones, no booking','WordPress (2015 theme)'),
 ('Corner Crumb Bakery','cornercrumb.example','Café','Redfern','','Josh','Kim','Owner','Opening hours out of date','Wix')]
camp='camp1'; pids=[]
for i,(n,d,ind,loc,_,fn,ln,title,note,tech) in enumerate(cos):
  cid=f'co{i}'; pid=f'pr{i}'; pids.append(pid)
  c.execute("insert into companies(id,name,domain,website,description,industry,location,source,created_at,updated_at) values(?,?,?,?,?,?,?,?,?,?)",(cid,n,d,'https://'+d,f'{ind} in {loc}, Sydney',ind,loc+', Sydney','openstreetmap',T(300-i),T(300-i)))
  c.execute("insert into observations(id,company_id,signal_code,collector,value_num,value_text,observed_at) values(?,?,?,?,?,?,?)",(f'ob{i}a',cid,'NO_ONLINE_BOOKING','website',1,'',T(280)))
  c.execute("insert into observations(id,company_id,signal_code,collector,value_text,observed_at) values(?,?,?,?,?,?)",(f'ob{i}b',cid,'TECH_STACK','website',tech,T(280)))
  c.execute("insert into prospects(id,company_id,first_name,last_name,email,email_verified,title,source,status,score,personalization_notes,company,industry,created_at,updated_at,email_status,stage) values(?,?,?,?,?,1,?,?,?,?,?,?,?,?,?,?,?)",(pid,cid,fn,ln,f'{fn.lower()}@{d}',title,'company website (About page)','new',88-i*4,note,n,ind,T(250),T(250),'verified','new'))
c.execute("insert into campaigns(id,name,sequence_json,prospect_ids_json,status,created_at) values(?,?,?,?,?,?)",(camp,'Sydney cafés & salons','[]',json.dumps(pids),'active',T(240)))
bodies={
 'pr0':("Your menu, without the PDF","Hi Mia,\n\nI had a flat white at Little Fern last week and went to your site to check the brunch menu. It opened as a PDF that was hard to read on my phone.\n\nWe build quick, mobile-first sites for Sydney cafés, with the menu as real text and a Find us button that opens Maps.\n\nWorth a 15-minute chat?\n\nSam\nPixel & Pine Studio"),
 'pr1':("Bookings at Salon Rosa","Hi Priya,\n\nI noticed Salon Rosa takes bookings by phone only, and your prices aren't on the site yet.\n\nWe set up simple sites with online booking for salons in the inner west, so clients can book at 11pm without calling.\n\nOpen to a quick look at an example?\n\nSam\nPixel & Pine Studio"),
 'pr2':("A menu for Bean There","Hi Tom,\n\nYour Instagram makes me hungry, but your website doesn't show a menu or your hours yet.\n\nWe make small, fast café sites that are easy to update from your phone.\n\nHappy to send two examples from Glebe?\n\nSam"),
 'pr3':("Shear Joy on a phone","Hi Lena,\n\nI tried Shear Joy's site on my phone and the gallery overlaps the booking info.\n\nWe rebuild salon sites mobile-first, with booking built in.\n\nWould a before-and-after mock-up help?\n\nSam"),
}
for i,(pid,(sub,b)) in enumerate(bodies.items()):
  em=c.execute('select email from prospects where id=?',(pid,)).fetchone()[0]
  c.execute("insert into outbox(id,campaign_id,prospect_id,step,kind,to_email,subject,body,status,created_at,updated_at) values(?,?,?,?,?,?,?,?,?,?,?)",(f'ob_{pid}',camp,pid,1,'sequence',em,sub,b,'pending_review',T(60-i),T(60-i)))
# a conversation: pr4 (Josh) replied
thread=[{"sender":"sellbird","content":"Hi Josh,\n\nCorner Crumb's opening hours on your site still say you close at 2pm on Sundays, but Google says 4pm. A quick site refresh could fix that and add online orders.\n\nWorth a chat?\n\nSam","timestamp":T(1500)},
        {"sender":"prospect","content":"Hi Sam, sounds interesting. What would this cost?","timestamp":T(12)}]
c.execute("insert into conversations(id,prospect_id,campaign_id,channel,thread_json,intent,stage,status,created_at,updated_at) values(?,?,?,?,?,?,?,?,?,?)",('cv4','pr4',camp,'email',json.dumps(thread),'interested','engaged','replied',T(1500),T(12)))
c.execute("update prospects set status='replied', stage='engaged' where id='pr4'")
c.execute("insert into outbox(id,campaign_id,prospect_id,conversation_id,step,kind,to_email,subject,body,status,created_at,updated_at) values(?,?,?,?,?,?,?,?,?,?,?,?)",('ob_reply4',camp,'pr4','cv4',1,'reply','josh@cornercrumb.example','Re: Corner Crumb hours',"Hi Josh,\n\nGreat question. A café site like yours starts at $1,200: menu, hours, Maps and online orders, live in about two weeks.\n\nI could show you a quick mock-up of Corner Crumb on Thursday. Would 10am or 2pm suit?\n\nSam",'pending_review',T(10),T(10)))
c.commit(); print('seeded')
