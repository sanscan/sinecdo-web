<?php
declare(strict_types=1);
define('CP_UNIT_TEST', true);
require __DIR__.'/../api/creator-partners-intake.php';
$n=0;
function check(string $name,bool $ok):void{global $n;if(!$ok)throw new RuntimeException('FAIL CP relay '.$name);$n++;echo 'PASS CP relay '.$name.PHP_EOL;}
$secret=str_repeat('a',64);
$d=['request_id'=>'12345678-1234-4123-8123-123456789abc','name'=>'QA Persona','email'=>'QA@EXAMPLE.INVALID','country'=>'Argentina','instagram'=>'https://www.instagram.com/qa_cp_demo/?test=1','specialty'=>'=1+1','web'=>'','community'=>'Necesidad sintética','product'=>'No','fit'=>'Sí','privacy'=>true,'contact'=>true,'privacy_version'=>CP_PRIVACY_VERSION,'website_check'=>'','attribution'=>['utm_source'=>'qa','utm_medium'=>'internal','utm_campaign'=>'not allowed?']];
$p=cp_validate($d);
check('valid request normalized',is_array($p)&&$p['email']==='qa@example.invalid'&&$p['instagram']==='qa_cp_demo'&&$p['utm_campaign']==='');
check('no consent no record',cp_validate(array_replace($d,['contact'=>false]))===null&&cp_validate(array_replace($d,['privacy'=>'true']))===null);
check('wrong privacy version refused',cp_validate(array_replace($d,['privacy_version'=>'old']))===null);
check('honeypot refused',cp_validate(array_replace($d,['website_check'=>'spam']))===null);
check('array and oversized input refused',cp_validate(array_replace($d,['name'=>['bad']]))===null&&cp_validate(array_replace($d,['community'=>str_repeat('x',1501)]))===null);
check('malformed email and instagram refused',cp_validate(array_replace($d,['email'=>"a@example.invalid\r\nBcc:x"]))===null&&cp_validate(array_replace($d,['instagram'=>'https://example.invalid/handle']))===null);
check('invalid uuid and enum refused',cp_validate(array_replace($d,['request_id'=>'abc']))===null&&cp_validate(array_replace($d,['fit'=>'anything']))===null);
$now=1796300000;$token=cp_issue_token($secret,$now);
check('signed form challenge accepted after min age',cp_token_ok($token,$secret,$now+2));
check('early stale tampered token refused',!cp_token_ok($token,$secret,$now+1)&&!cp_token_ok($token,$secret,$now+3601)&&!cp_token_ok($token,str_repeat('b',64),$now+3));
$e=json_decode(cp_envelope(['action'=>'apply','mode'=>'production','application'=>$p],$secret,$now),true);
check('envelope signature and payload valid',hash_equals(hash_hmac('sha256',$e['timestamp'].'.'.$e['payload'],$secret),$e['signature'])&&json_decode($e['payload'],true)['application']===$p);
$dir=sys_get_temp_dir().'/cp-qa-'.bin2hex(random_bytes(8));mkdir($dir,0700);mkdir($dir.'/public',0700);
$_SERVER['DOCUMENT_ROOT']=$dir.'/public';$_SERVER['REMOTE_ADDR']='192.0.2.1';
try{
 $cfg=['private_root'=>$dir,'secret'=>$secret];
 check('private runtime permits first request',cp_rate($cfg,$p)===true);
 check('second and third request permitted',cp_rate($cfg,$p)===true&&cp_rate($cfg,$p)===true);
 check('identity daily cap enforced',cp_rate($cfg,$p)===false);
 $file=file_get_contents($dir.'/partners-runtime/rate.json');
 check('rate data contains no raw IP email handle',!str_contains($file,'192.0.2.1')&&!str_contains($file,$p['email'])&&!str_contains($file,$p['instagram']));
 file_put_contents($dir.'/partners-runtime/rate.json','{broken');
 check('corrupt rate file fails closed',cp_rate($cfg,$p)===null);
 check('missing configuration remains disabled',cp_config()===null);
}finally{
 foreach(glob($dir.'/partners-runtime/*')?:[] as $f)unlink($f);
 if(is_dir($dir.'/partners-runtime'))rmdir($dir.'/partners-runtime');
 rmdir($dir.'/public');rmdir($dir);
}
echo 'ALL CP RELAY CHECKS PASSED: '.$n.PHP_EOL;
