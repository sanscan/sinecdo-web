<?php
declare(strict_types=1);
// Private operator CLI only. Never expose a secret or enable a public QA route.
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
define('CP_UNIT_TEST',true);
require __DIR__.'/../../api/creator-partners-intake.php';
$cfgPath=$argv[1]??'';
$action=$argv[2]??'ping';
if(!is_file($cfgPath)||!in_array($action,['ping','qa-apply'],true)){fwrite(STDERR,"Usage: php probe.php /private/config.php [ping|qa-apply]\n");exit(2);}
$cfg=require $cfgPath;
if(!is_array($cfg)||!in_array($cfg['mode']??'',['qa','production'],true)||!preg_match('/^[a-f0-9]{64}$/D',(string)($cfg['secret']??''))||!preg_match('~^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$~D',(string)($cfg['receiver_url']??'')))exit(2);
if($action==='ping'){
 $r=cp_relay($cfg,['action'=>'ping','mode'=>$cfg['mode']]);
 $out=['ok'=>($r['ok']??false)===true,'mode'=>$r['mode']??null,'enabled'=>$r['enabled']??null,'privacy_version'=>$r['privacy_version']??null,'worker'=>$r['worker']??null];
 echo json_encode($out,JSON_PRETTY_PRINT).PHP_EOL;exit($out['ok']?0:1);
}
if($cfg['mode']!=='qa'){fwrite(STDERR,"Synthetic apply is restricted to QA.\n");exit(2);}
$hex=bin2hex(random_bytes(16));$hex[12]='4';$hex[16]='8';
$id=substr($hex,0,8).'-'.substr($hex,8,4).'-'.substr($hex,12,4).'-'.substr($hex,16,4).'-'.substr($hex,20,12);
$a=['request_id'=>$id,'name'=>'QA Remote Relay','email'=>'qa+'.substr($hex,0,12).'@example.invalid','country'=>'Argentina','instagram'=>'qa_cp_'.substr($hex,0,12),'specialty'=>'Prueba remota','web'=>'','community'=>'Fixture sintético de relay, sin datos reales','product'=>'No','fit'=>'Sí','privacy'=>true,'contact'=>true,'privacy_version'=>CP_PRIVACY_VERSION,'website_check'=>'','attribution'=>['utm_source'=>'qa','utm_medium'=>'internal','utm_campaign'=>'launch']];
$p=cp_validate($a);if(!$p)exit(2);
$payload=['action'=>'apply','mode'=>'qa','application'=>$p];
$r1=cp_relay($cfg,$payload);$r2=cp_relay($cfg,$payload);
$ok=($r1['ok']??false)===true&&($r2['ok']??false)===true&&($r1['request_id']??'')===$id&&($r2['request_id']??'')===$id&&preg_match('/^CP-[a-f0-9]{24}$/D',(string)($r1['receipt']??''))&&$r1['receipt']===$r2['receipt'];
echo json_encode(['ok'=>(bool)$ok,'request_id'=>$id,'receipt'=>$ok?$r1['receipt']:null],JSON_PRETTY_PRINT).PHP_EOL;exit($ok?0:1);
