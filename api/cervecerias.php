<?php
declare(strict_types=1);

// The web form is deliberately separate from the institutional lead receiver.
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
const MAILBOX = 'merchandising@sinecdo.com';
const PATHS = [
    'es'=>['Español','/cervecerias/'],
    'en'=>['Inglés','/en/breweries/'],
    'it'=>['Italiano','/it/birrifici/'],
];
// Stable IDs shared by the three menus. The visitor never supplies a label.
const PRODUCTS = [
    'Collarines para barriles', 'Pinta clásica 540 ml', 'Dublín 400 ml',
    'Stout 473 ml', 'Rigolleau 540 ml', 'Brunello 400 ml', 'Belga 500 ml',
    'London IPA 540 ml', 'Barone 600 ml', 'Stout 285 ml', 'Windsor 330 ml',
    'Gorras trucker', 'Remeras por estilo', 'Chombas de piqué',
    'Llavero destapador circular', 'Llavero destapador rectangular',
    'Desarrollo de llavero a medida', 'Posavasos personalizados',
    'Ploteo de heladera', 'Cenefas para góndola', 'Salientes y esquineros',
    'Afiches impresos', 'Identificadores de canilla', 'Pack para compartir 2 + 2',
    'Diseño de caja y troquel', 'Cofre de regalo a medida', 'Campaña de lanzamiento',
    'Diseño de latas y etiquetas', 'Trípticos y catálogos impresos'
];
function reject(int $status=422, string $code='invalid'): never {
    http_response_code($status);
    echo json_encode(['ok'=>false,'error'=>$code]);
    exit;
}
function accepted(string $reference): never {
    http_response_code(200);
    echo json_encode(['ok'=>true,'reference'=>$reference]);
    exit;
}
function down(): never { reject(503,'unavailable'); }
function field(array $data,string $key,int $max,bool $multiline=false): string {
    $value=$data[$key]??'';
    if (!is_string($value)) reject();
    if ($multiline) $value=str_replace(["\r\n","\r"],"\n",$value);
    if (preg_match($multiline ? '/[\x00-\x08\x0B-\x1F\x7F]/' : '/[\x00-\x1F\x7F]/',$value)) reject();
    if (preg_match_all('/./us',$value)>$max) reject();
    return trim($value);
}
function private_directory(): string {
    $root=realpath($_SERVER['DOCUMENT_ROOT'] ?? '') ?: dirname(__DIR__);
    $fallback=rtrim(sys_get_temp_dir(),'/').'/sinecdo-brew-'.substr(hash('sha256',__DIR__),0,18);
    foreach ([dirname($root).'/sinecdo-runtime/cervecerias',$fallback] as $dir) {
        if (is_link($dir) || (!is_dir($dir) && !@mkdir($dir,0700,true) && !is_dir($dir))) continue;
        $real=realpath($dir);
        if (!$real || str_starts_with($real.'/', $root.'/') || !is_writable($real)) continue;
        if (fileowner($real)!==fileowner(__FILE__) && !@chmod($real,0700)) continue;
        return $real;
    }
    down();
}
function persist(string $dir,array $state): void {
    $file=$dir.'/requests.json';
    $raw=json_encode($state,JSON_THROW_ON_ERROR);
    $tmp=$file.'.tmp';
    if (@file_put_contents($tmp,$raw)!==strlen($raw) || !@rename($tmp,$file)) down();
}
set_exception_handler(static function(Throwable $error): void { down(); });
if (($_SERVER['REQUEST_METHOD']??'')!=='POST') {
    header('Allow: POST');
    reject(405,'method');
}
if (!in_array($_SERVER['HTTP_ORIGIN']??'', ['https://sinecdo.com','https://www.sinecdo.com'],true)) reject(403,'origin');
if (strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json') reject(415,'format');
if ((int)($_SERVER['CONTENT_LENGTH']??0)>24576) reject(413,'size');
$raw=file_get_contents('php://input',false,null,0,24577);
if (!is_string($raw) || strlen($raw)>24576) reject(413,'size');
$data=json_decode($raw,true,8);
if (!is_array($data) || ($data['consent']??null)!==true || ($data['website']??null)!=='') reject();
$id=field($data,'requestId',36);
if (!preg_match('/\A(?:[0-9a-f]{32}|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})\z/i',$id)) reject();
$lang=field($data,'lang',2);
$name=field($data,'name',100);
$email=field($data,'email',254);
$phone=field($data,'phone',40);
$brand=field($data,'brand',90);
$town=field($data,'town',100);
$day=field($data,'day',10);
$details=field($data,'details',1600,true);
if (!isset(PATHS[$lang]) || $name==='' || !filter_var($email,FILTER_VALIDATE_EMAIL)
    || preg_match('/[^\x21-\x7e]|[<>,;"]/', $email)) reject();
if ($phone!=='' && !preg_match('~\A[+0-9 ()#./-]+\z~',$phone)) reject();
if ($day!=='' && (!preg_match('/\A(\d{4})-(\d{2})-(\d{2})\z/',$day,$match)
    || !checkdate((int)$match[2],(int)$match[3],(int)$match[1]))) reject();
$items=$data['items']??null;
if (!is_array($items) || !array_is_list($items) || count($items)>count(PRODUCTS) || (!$items && $details==='')) reject();
$lines=[];
foreach ($items as $row) {
    if (!is_array($row)) reject();
    $index=$row['id']??null;
    $qty=$row['qty']??null;
    if (!is_int($index) || !isset(PRODUCTS[$index]) || isset($lines[$index])
        || !is_string($qty) || !preg_match('/\A(?:[1-9]\d{0,7})?\z/',$qty)) reject();
    $lines[$index]='• '.PRODUCTS[$index].' · '.($qty===''?'cantidad a definir':$qty.' un.');
}
[$language,$path]=PATHS[$lang];
$date=$day===''?'A definir':implode('/',array_reverse(explode('-',$day)));
$body=implode("\n",[
    "CONTACTO", $name, $email,
    'WhatsApp · '.($phone!==''?$phone:'Sin indicar'),
    'Marca · '.($brand!==''?$brand:'Sin indicar'),
    '', 'PRODUCTOS Y SERVICIOS',
    $lines?implode("\n",$lines):'Consulta personalizada, sin selección previa.',
    '', 'ENTREGA',
    'Localidad · '.($town!==''?$town:'A definir'),
    'Fecha estimada · '.$date,
    '', 'DETALLES DEL PEDIDO', $details!==''?$details:'Sin comentarios adicionales.',
    '', 'Origen · https://sinecdo.com'.$path, 'Idioma de la consulta · '.$language,
    'El visitante aceptó el uso de sus datos para responder esta consulta.'
]);
// Keep only short-lived opaque digests for idempotency and throttling. No form contents on disk.
umask(0077);
$dir=private_directory();
$lock=@fopen($dir.'/state.lock','c');
if (!$lock || !flock($lock,LOCK_EX)) down();
$now=time();
$file=$dir.'/requests.json';
$state=is_file($file)?json_decode((string)@file_get_contents($file),true,16,JSON_THROW_ON_ERROR):[
  'key'=>bin2hex(random_bytes(32)), 'requests'=>[], 'hits'=>[]
];
if (!isset($state['key'],$state['requests'],$state['hits'])) down();
$digest=static fn(string $s): string=>hash_hmac('sha256',$s,$state['key']);
$key=$digest('id:'.strtolower($id));
$fingerprint=$digest('data:'.$body);
$ip=$digest('source:'.($_SERVER['REMOTE_ADDR']??''));
$state['requests']=array_filter($state['requests'],static fn($r)=>$r['expires']>$now);
$state['hits']=array_values(array_filter($state['hits'],static fn($v)=>$v[0]>$now-600));
$previous=$state['requests'][$key]??null;
if ($previous) {
    if ($previous['fingerprint']!==$fingerprint) reject(409,'conflict');
    if ($previous['status']==='accepted') accepted($previous['reference']);
    down();
}
$recent=0;
$minute=0;
foreach ($state['hits'] as [$stamp,$source]) {
    if ($source===$ip) $recent++;
    if ($stamp>$now-60) $minute++;
}
if ($recent>=5 || $minute>=8) {
    header('Retry-After: '.($recent>=5?'600':'60'));
    reject(429,'too_many');
}
$state['hits'][]=[$now,$ip];
$reference='CER-'.strtoupper(substr($key,0,12));
$state['requests'][$key]=['fingerprint'=>$fingerprint,'status'=>'pending','reference'=>$reference,'expires'=>$now+180];
persist($dir,$state);
$subject='[Sinecdo] Consulta Cervecerias - '.$reference.' - '.strtoupper($lang);
$headers=[
  'From'=>'Sinecdo Cervecerias <'.MAILBOX.'>',
  'Reply-To'=>$email,
  'MIME-Version'=>'1.0',
  'Content-Type'=>'text/plain; charset=UTF-8',
  'Content-Transfer-Encoding'=>'base64',
  'Auto-Submitted'=>'auto-generated'
];
$text="Consulta de cervecerías · $reference\n".(new DateTimeImmutable('now',new DateTimeZone('America/Argentina/Buenos_Aires')))->format('d/m/Y H:i')." (Argentina)\n\n".$body;
$encoded=chunk_split(base64_encode(str_replace("\n","\r\n",$text)),76,"\r\n");
$ok=false;
try {
    if (is_callable('mail')) $ok=@mail(MAILBOX,$subject,$encoded,$headers);
} catch (Throwable $e) { $ok=false; }
if (!$ok) {
    unset($state['requests'][$key]);
    persist($dir,$state);
    down();
}
$state['requests'][$key]['status']='accepted';
$state['requests'][$key]['expires']=$now+86400;
persist($dir,$state);
accepted($reference);
