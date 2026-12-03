<?php
declare(strict_types=1);
/* Independent Creator Partners receiver. No B2B fallback, no secrets in repo. */
const CP_VERSION = 'cp-intake-1';
const CP_PRIVACY_VERSION = 'CP-2026-12-03.1';
function cp_reply(int $status, array $body): never {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function cp_host(): string {
    return strtolower((string)preg_replace('/:\d+$/', '', (string)($_SERVER['HTTP_HOST'] ?? '')));
}
function cp_config(): ?array {
    $doc = realpath((string)($_SERVER['DOCUMENT_ROOT'] ?? ''));
    if (!$doc) return null;
    $path = getenv('SINECDO_PARTNERS_CONFIG') ?: dirname($doc).'/sinecdo-private/creator-partners-config.php';
    $real = realpath($path);
    if (!$real || $real === $doc || str_starts_with($real, $doc.DIRECTORY_SEPARATOR) || !is_file($real)) return null;
    $cfg = require $real;
    if (!is_array($cfg) || ($cfg['enabled'] ?? false) !== true ||
        ($cfg['privacy_approved'] ?? false) !== true ||
        ($cfg['receiver_verified'] ?? false) !== true ||
        ($cfg['privacy_version'] ?? '') !== CP_PRIVACY_VERSION ||
        ($cfg['mode'] ?? '') !== 'production' ||
        !is_string($cfg['secret'] ?? null) || !preg_match('/^[0-9a-f]{64}$/D', $cfg['secret']) ||
        !is_string($cfg['receiver_url'] ?? null) || !preg_match('~^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$~D', $cfg['receiver_url']) ||
        !function_exists('curl_init')) return null;
    $cfg['private_root'] = dirname($real);
    return $cfg;
}
function cp_string(array $data, string $key, int $max, bool $required=true): ?string {
    $v = $data[$key] ?? '';
    if (!is_string($v) || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $v) || !preg_match('//u', $v)) return null;
    $v = trim(str_replace(["\r\n", "\r"], "\n", $v));
    $len = function_exists('mb_strlen') ? mb_strlen($v, 'UTF-8') : preg_match_all('/./us', $v);
    if ($len === false || $len > $max || ($required && $v === '')) return null;
    return $v;
}
function cp_validate(array $d): ?array {
    $fields = ['request_id'=>36,'name'=>180,'email'=>254,'country'=>60,'instagram'=>180,'specialty'=>180,'web'=>180,'community'=>1500,'product'=>30,'fit'=>40];
    $o = [];
    foreach ($fields as $k=>$max) {
        $v = cp_string($d,$k,$max,$k!=='web');
        if ($v === null) return null;
        $o[$k]=$v;
    }
    if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iD',$o['request_id'])) return null;
    $o['request_id']=strtolower($o['request_id']);
    $o['email']=strtolower($o['email']);
    if (!filter_var($o['email'],FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/',$o['email'])) return null;
    $countries=['Argentina','Bolivia','Brasil','Chile','Colombia','Costa Rica','Ecuador','España','México','Paraguay','Perú','Uruguay','Estados Unidos','Otro'];
    if (!in_array($o['country'],$countries,true) || !in_array($o['product'],['Sí','No','En desarrollo'],true) ||
        !in_array($o['fit'],['Sí','Quiero conocer más','No'],true)) return null;
    $handle = strtolower($o['instagram']);
    if (preg_match('~^(?:https?://)?(?:www\.)?instagram\.com/([a-z0-9._]{1,30})/?(?:\?[^#]*)?$~iD',$handle,$m)) $handle=$m[1];
    else $handle=preg_replace('/^@/','',$handle);
    if (!is_string($handle) || !preg_match('/^[a-z0-9._]{1,30}$/D',$handle)) return null;
    $o['instagram']=$handle;
    if (($d['privacy']??null)!==true || ($d['contact']??null)!==true || ($d['privacy_version']??'')!==CP_PRIVACY_VERSION ||
        ($d['website_check']??null)!=='') return null;
    $o['privacy']=true;$o['contact']=true;$o['privacy_version']=CP_PRIVACY_VERSION;
    // No arbitrary URL, referrer, campaign text or client-selected recipient.
    $attr=is_array($d['attribution']??null)?$d['attribution']:[];
    foreach(['utm_source','utm_medium','utm_campaign'] as $k) {
        $v=$attr[$k]??'';
        $o[$k]=is_string($v)&&preg_match('/^[A-Za-z0-9_.-]{0,100}$/D',$v)?$v:'';
    }
    return $o;
}
function cp_issue_token(string $secret, ?int $now=null): string {
    $body=(string)($now??time()).'.'.bin2hex(random_bytes(16));
    return $body.'.'.hash_hmac('sha256','cp-form-v1.'.$body,$secret);
}
function cp_token_ok($token,string $secret,?int $now=null):bool {
    if(!is_string($token)||!preg_match('/^(\d{10})\.([a-f0-9]{32})\.([a-f0-9]{64})$/D',$token,$m))return false;
    $age=($now??time())-(int)$m[1];
    return $age>=2&&$age<=3600&&hash_equals(hash_hmac('sha256','cp-form-v1.'.$m[1].'.'.$m[2],$secret),$m[3]);
}
function cp_rate(array $cfg,array $d): ?bool {
    $dir=$cfg['private_root'].'/partners-runtime';
    if(!is_dir($dir)&&!@mkdir($dir,0700,true))return null;
    $real=realpath($dir);$doc=realpath((string)($_SERVER['DOCUMENT_ROOT']??''));
    if(!$real||!$doc||$real===$doc||str_starts_with($real,$doc.DIRECTORY_SEPARATOR)||!str_starts_with($real,$cfg['private_root'].DIRECTORY_SEPARATOR))return null;
    $f=@fopen($real.'/rate.json','c+');
    if(!$f)return null;
    @chmod($real.'/rate.json',0600);
    try {
        if(!flock($f,LOCK_EX))return null;
        $raw=stream_get_contents($f,1000001);
        if($raw===false||strlen($raw)>1000000)return null;
        $rows=$raw===''?[]:json_decode($raw,true);
        if(!is_array($rows))return null;
        $now=time();
        foreach($rows as $k=>$row)if(!is_array($row)||($row['until']??0)<=$now)unset($rows[$k]);
        $ip=(string)($_SERVER['REMOTE_ADDR']??'unknown'); // never trust forwarded headers
        $key=static fn(string $type,string $s):string=>$type.':'.hash_hmac('sha256',$s,$cfg['secret']);
        $rules=[[$key('ip',$ip),6,900],[$key('email',$d['email']),3,86400],[$key('handle',$d['instagram']),3,86400],['global',40,86400]];
        $allowed=true;
        foreach($rules as [$k,$limit,$window])if(($rows[$k]['count']??0)>=$limit)$allowed=false;
        if($allowed)foreach($rules as [$k,$limit,$window]){
            if(!isset($rows[$k]))$rows[$k]=['until'=>$now+$window,'count'=>0];
            $rows[$k]['count']++;
        }
        $encoded=json_encode($rows,JSON_THROW_ON_ERROR);
        if(!rewind($f)||!ftruncate($f,0)||fwrite($f,$encoded)!==strlen($encoded)||!fflush($f))return null;
        return $allowed;
    }catch(Throwable $e){return null;}finally{flock($f,LOCK_UN);fclose($f);}
}
function cp_envelope(array $payload,string $secret,?int $now=null):string{
    $raw=json_encode($payload,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
    $timestamp=(string)($now??time());
    return json_encode(['timestamp'=>$timestamp,'payload'=>$raw,'signature'=>hash_hmac('sha256',$timestamp.'.'.$raw,$secret)],JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
}
function cp_relay(array $cfg,array $payload):?array{
    $ch=curl_init($cfg['receiver_url']);
    if($ch===false)return null;
    curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>cp_envelope($payload,$cfg['secret']),CURLOPT_HTTPHEADER=>['Content-Type: application/json'],CURLOPT_RETURNTRANSFER=>true,CURLOPT_FOLLOWLOCATION=>true,CURLOPT_MAXREDIRS=>3,CURLOPT_TIMEOUT=>25,CURLOPT_CONNECTTIMEOUT=>8,CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,CURLOPT_REDIR_PROTOCOLS=>CURLPROTO_HTTPS,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2]);
    $raw=curl_exec($ch);$status=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
    if(!is_string($raw)||$status!==200||strlen($raw)>4096)return null;
    $res=json_decode($raw,true);
    if(!is_array($res))return null;
    return $res;
}
function cp_main():never {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex, nofollow, noarchive');
    header('X-Sinecdo-Partners-Version: '.CP_VERSION);
    $host=cp_host();
    if(!in_array($host,['sinecdo.com','www.sinecdo.com'],true))cp_reply(503,['ok'=>false,'code'=>'not_configured']);
    $method=$_SERVER['REQUEST_METHOD']??'';
    if(!in_array($method,['GET','POST'],true)){header('Allow: GET, POST');cp_reply(405,['ok'=>false,'code'=>'method']);}
    $cfg=cp_config();
    if($cfg===null)cp_reply(503,['ok'=>false,'code'=>'not_configured']);
    if($method==='GET')cp_reply(200,['ok'=>true,'ready'=>true,'version'=>CP_VERSION,'privacy_version'=>CP_PRIVACY_VERSION,'token'=>cp_issue_token($cfg['secret'])]);
    if(($_SERVER['HTTP_ORIGIN']??'')!=='https://'.$host || (isset($_SERVER['HTTP_SEC_FETCH_SITE'])&&$_SERVER['HTTP_SEC_FETCH_SITE']!=='same-origin'))cp_reply(403,['ok'=>false,'code'=>'origin']);
    if(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json')cp_reply(415,['ok'=>false,'code'=>'content_type']);
    if((int)($_SERVER['CONTENT_LENGTH']??0)>16000)cp_reply(413,['ok'=>false,'code'=>'too_large']);
    $raw=file_get_contents('php://input',false,null,0,16001);
    if($raw===false||strlen($raw)>16000)cp_reply(413,['ok'=>false,'code'=>'too_large']);
    $d=json_decode($raw,true);
    if(!is_array($d))cp_reply(400,['ok'=>false,'code'=>'invalid']);
    if(!cp_token_ok($d['token']??null,$cfg['secret']))cp_reply(400,['ok'=>false,'code'=>'challenge']);
    $p=cp_validate($d);
    if($p===null)cp_reply(400,['ok'=>false,'code'=>'invalid']);
    $allowed=cp_rate($cfg,$p);
    if($allowed===null)cp_reply(503,['ok'=>false,'code'=>'not_configured']);
    if(!$allowed){header('Retry-After: 900');cp_reply(429,['ok'=>false,'code'=>'rate_limit']);}
    $res=cp_relay($cfg,['action'=>'apply','mode'=>'production','application'=>$p]);
    if(($res['ok']??false)===true&&($res['request_id']??'')===$p['request_id']&&preg_match('/^CP-[a-f0-9]{24}$/D',(string)($res['receipt']??'')))cp_reply(200,['ok'=>true,'request_id'=>$p['request_id'],'receipt'=>$res['receipt'],'version'=>CP_VERSION]);
    $code=$res['code']??'upstream';
    if(in_array($code,['conflict','review_identity'],true))cp_reply(409,['ok'=>false,'code'=>$code]);
    if($code==='rate_limit')cp_reply(429,['ok'=>false,'code'=>'rate_limit']);
    if($code==='invalid')cp_reply(400,['ok'=>false,'code'=>'invalid']);
    cp_reply(503,['ok'=>false,'code'=>'upstream']);
}
if(!(PHP_SAPI==='cli'&&defined('CP_UNIT_TEST')))cp_main();
