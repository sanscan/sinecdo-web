<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow, noarchive');
function cp_contact_reply(int $status,array $body): never { http_response_code($status); echo json_encode($body,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
$host=strtolower((string)preg_replace('/:\\d+$/','',(string)($_SERVER['HTTP_HOST']??'')));
if(!in_array($host,['sinecdo.com','www.sinecdo.com'],true))cp_contact_reply(404,['ok'=>false,'message'=>'No disponible.']);
if(($_SERVER['REQUEST_METHOD']??'')!=='POST'){header('Allow: POST');cp_contact_reply(405,['ok'=>false,'message'=>'Método no permitido.']);}
$origin=$_SERVER['HTTP_ORIGIN']??'';if($origin!==''&&$origin!=='https://'.$host)cp_contact_reply(403,['ok'=>false,'message'=>'Solicitud no válida.']);
if((int)($_SERVER['CONTENT_LENGTH']??0)>12000)cp_contact_reply(413,['ok'=>false,'message'=>'La consulta es demasiado extensa.']);
$name=trim((string)($_POST['name']??''));$email=strtolower(trim((string)($_POST['email']??'')));$message=trim((string)($_POST['message']??''));$honeypot=trim((string)($_POST['website_check']??''));
if($honeypot!=='')cp_contact_reply(200,['ok'=>true]);
if(($_POST['contact_consent']??'')!=='yes'||$name===''||strlen($name)>300||!filter_var($email,FILTER_VALIDATE_EMAIL)||preg_match('/[\\r\\n]/',$email)||$message===''||strlen($message)>8000)cp_contact_reply(400,['ok'=>false,'message'=>'Revisá los campos e intentá nuevamente.']);
if(preg_match('/[\\x00-\\x08\\x0B\\x0C-\\x1F\\x7F]/',$name.$message))cp_contact_reply(400,['ok'=>false,'message'=>'El mensaje contiene caracteres no válidos.']);
if(session_status()!==PHP_SESSION_ACTIVE){session_name('sinecdo_cp_contact');session_start(['cookie_secure'=>true,'cookie_httponly'=>true,'cookie_samesite'=>'Lax','use_strict_mode'=>true]);}
$now=time();$recent=array_values(array_filter($_SESSION['cp_contact_times']??[],static fn($t)=>is_int($t)&&$t>$now-900));if(count($recent)>=3)cp_contact_reply(429,['ok'=>false,'message'=>'Recibimos varios intentos desde este navegador. Probá nuevamente en unos minutos.']);$recent[]=$now;$_SESSION['cp_contact_times']=$recent;
$subject='Nueva consulta — Sinecdo Creator Partners';$body="Nueva consulta desde Sinecdo Creator Partners\n\nNombre: ".$name."\nEmail: ".$email."\n\nConsulta:\n".$message."\n";
$headers=['From: Sinecdo Creator Partners <partners@sinecdo.com>','Reply-To: '.$email,'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','X-Mailer: PHP/'.phpversion()];
$sent=@mail('partners@sinecdo.com',$subject,$body,implode("\r\n",$headers),'-fpartners@sinecdo.com');
if(!$sent)cp_contact_reply(503,['ok'=>false,'message'=>'No pudimos enviar tu consulta en este momento. Escribinos directamente a partners@sinecdo.com.']);
cp_contact_reply(200,['ok'=>true,'message'=>'accepted']);
