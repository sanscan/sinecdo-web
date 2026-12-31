"""Exercise the quote route with PHP's mail transport replaced by a local capture script."""
import email, email.policy, json, os, shutil, subprocess, tempfile, time, uuid
from pathlib import Path
from urllib.request import build_opener, ProxyHandler, Request
from urllib.error import HTTPError
url='http://127.0.0.1:8791/api/cervecerias.php'
http=build_opener(ProxyHandler({}))
def request(body,status,origin='https://sinecdo.com'):
    req=Request(url, data=json.dumps(body).encode('utf-8') if body is not None else None,
                headers={'Content-Type':'application/json', 'Origin':origin})
    try: response=http.open(req,timeout=5)
    except HTTPError as e: response=e
    with response:
        data=json.loads(response.read())
        assert response.status==status and data['ok']==(status==200),(response.status,data)
        return data
with tempfile.TemporaryDirectory() as tmp:
    wd=Path(tmp)
    (wd/'public/api').mkdir(parents=True)
    shutil.copy('api/cervecerias.php',wd/'public/api')
    (wd/'transport').write_text('#!/bin/sh\n[ -f "$MAIL_DIR/fail" ] && exit 75\ncat > "$(mktemp "$MAIL_DIR/out.XXXXXX")"\n')
    proc=subprocess.Popen(['php','-d','sendmail_path=/bin/sh '+str(wd/'transport'),'-S','127.0.0.1:8791','-t',str(wd/'public')],env={**os.environ,'MAIL_DIR':tmp})
    try:
        for _ in range(50):
            try:
                request(None,405)
                break
            except OSError: time.sleep(.1)
        else: raise RuntimeError('PHP startup failed')
        data=dict(requestId=str(uuid.uuid4()),lang='es',name='María Gómez',email='test@example.com',phone='+54 11 1111 2222',
                  brand='Prueba',town='Rosario',day='2027-03-15',details='Revisar la producción de la IPA.\nDos tintas.',
                  items=[{'id':i,'qty':str(i+1) if i!=28 else ''} for i in range(29)],website='',consent=True)
        request(data,403,'https://example.org')
        for override in [dict(consent=False),dict(website='filled'),dict(email=''),dict(name=''),dict(items=[],details=''),
                         dict(day='2027-02-29'),dict(items=[dict(id=29,qty='1')]),dict(items=[dict(id=0,qty='0')]),
                         dict(items=[dict(id=1,qty='1')]*2),dict(details='abc'*600),dict(email='a@example.org\r\nBcc: b@example.com')]:
            request({**data,**override},422)
        assert not list(wd.glob('out.*'))
        result=request(data,200)
        assert result['reference'].startswith('CER-')
        assert request(data,200)==result
        request({**data,'name':'Other'},409)
        outputs=list(wd.glob('out.*'))
        assert len(outputs)==1
        mail=email.message_from_bytes(outputs[0].read_bytes(),policy=email.policy.default)
        assert mail['To']=='merchandising@sinecdo.com' and mail['Reply-To']==data['email']
        assert mail['From'].addresses[0].addr_spec=='merchandising@sinecdo.com'
        assert not mail['Cc'] and not mail['Bcc'] and result['reference'] in mail['Subject']
        text=mail.get_content().replace('\r\n','\n')
        for term in [data[k] for k in ['name','email','phone','town','brand','details']]+['15/03/2027','Collarines para barriles · 1 un.','Dublín 400 ml · 3 un.', 'Trípticos y catálogos impresos · cantidad a definir']:
            assert term in text,term
        assert text.count('• ')==29
        for lang in ['en','it']:
            data.update(requestId=str(uuid.uuid4()),lang=lang,items=[])
            request(data,200)
        data.update(requestId=str(uuid.uuid4()))
        (wd/'fail').touch()
        request(data,503)
        (wd/'fail').unlink()
        request(data,200)
        request({**data,'requestId':str(uuid.uuid4())},429)
        assert len(list(wd.glob('out.*')))==4
        print('PASS · isolated email, recipients, 29 items, validation, languages, retry, throttling')
    finally:
        proc.terminate()
        proc.wait(timeout=5)
