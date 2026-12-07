// The finger and the eyes on a real iPhone screen (the Simulator), for checks/person/iphone.js.
// It runs as a UI test so that iOS itself delivers the touches, to Mobile Safari or anything else on the glass.
// It knows nothing about any app: it touches points, types, and says what the screen shows (a picture, and its words by reading them).
//   GET /shot    the whole screen as a PNG, one pixel per point
//   GET /words   every line of words on the screen: [{ t, x, y, w, h }] in points
//   POST /touch  { fingers: [[[ms, x, y], ...], ...], wait } each finger goes down at its first point and lifts at its last
//   POST /type { text }   POST /home   POST /front { app }   GET /quit
@import XCTest;
@import Vision;
@import UIKit;
#include <sys/socket.h>
#include <netinet/in.h>
#include <unistd.h>

@interface NSObject (TouchPaths) // XCTest's own way to play a touch along a path; not in its public headers
- (instancetype)initForTouchAtPoint:(CGPoint)point offset:(double)offset;
- (void)moveToPoint:(CGPoint)point atOffset:(double)offset;
- (void)liftUpAtOffset:(double)offset;
- (instancetype)initWithName:(NSString *)name interfaceOrientation:(long long)orientation;
- (void)addPointerEventPath:(id)path;
- (BOOL)synthesizeWithError:(NSError **)error;
@end

@interface Finger : XCTestCase
@end

@implementation Finger

static UIImage *screenNow(void) { return [[XCUIScreen mainScreen] screenshot].image; }

static NSData *shot(void) {
  UIImage *img = screenNow();
  CGSize pts = CGSizeMake(CGImageGetWidth(img.CGImage) / img.scale, CGImageGetHeight(img.CGImage) / img.scale);
  UIGraphicsImageRendererFormat *f = [UIGraphicsImageRendererFormat new];
  f.scale = 1; f.opaque = YES;
  return [[[UIGraphicsImageRenderer alloc] initWithSize:pts format:f] PNGDataWithActions:^(UIGraphicsImageRendererContext *c) { [img drawInRect:(CGRect){CGPointZero, pts}]; }];
}

static NSData *words(void) {
  UIImage *img = screenNow();
  CGFloat w = CGImageGetWidth(img.CGImage) / img.scale, h = CGImageGetHeight(img.CGImage) / img.scale;
  VNRecognizeTextRequest *req = [VNRecognizeTextRequest new];
  req.recognitionLevel = VNRequestTextRecognitionLevelAccurate;
  req.usesLanguageCorrection = NO;
  [[[VNImageRequestHandler alloc] initWithCGImage:img.CGImage options:@{}] performRequests:@[req] error:nil];
  NSMutableArray *out = [NSMutableArray new];
  for (VNRecognizedTextObservation *o in req.results) {
    CGRect b = o.boundingBox; // 0..1, measured from the bottom left
    [out addObject:@{ @"t": [o topCandidates:1].firstObject.string ?: @"", @"x": @(b.origin.x * w), @"y": @((1 - b.origin.y - b.size.height) * h), @"w": @(b.size.width * w), @"h": @(b.size.height * h) }];
  }
  return [NSJSONSerialization dataWithJSONObject:out options:0 error:nil];
}

static NSString *touch(NSArray *fingers) {
  id record = [[NSClassFromString(@"XCSynthesizedEventRecord") alloc] initWithName:@"person" interfaceOrientation:1];
  for (NSArray *pts in fingers) {
    id path = nil;
    for (NSArray *p in pts) {
      CGPoint at = CGPointMake([p[1] doubleValue], [p[2] doubleValue]);
      double t = [p[0] doubleValue] / 1000.0;
      if (!path) path = [[NSClassFromString(@"XCPointerEventPath") alloc] initForTouchAtPoint:at offset:t];
      else [path moveToPoint:at atOffset:t];
    }
    [path liftUpAtOffset:[[pts lastObject][0] doubleValue] / 1000.0];
    [record addPointerEventPath:path];
  }
  NSError *err = nil;
  return [record synthesizeWithError:&err] ? @"ok" : (err.localizedDescription ?: @"the touch could not be made");
}

- (void)testServe {
  int s = socket(AF_INET, SOCK_STREAM, 0), yes = 1;
  setsockopt(s, SOL_SOCKET, SO_REUSEADDR, &yes, sizeof yes);
  struct sockaddr_in a = { .sin_family = AF_INET, .sin_port = htons(4799), .sin_addr.s_addr = htonl(INADDR_LOOPBACK) };
  XCTAssertEqual(bind(s, (struct sockaddr *)&a, sizeof a), 0);
  listen(s, 8);
  __block BOOL done = NO;
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    while (!done) {
      int c = accept(s, NULL, NULL);
      if (c < 0) continue;
      NSMutableData *in = [NSMutableData new];
      char buf[65536];
      NSUInteger head = NSNotFound, need = 0;
      for (;;) { // read the headers, then as much body as Content-Length says
        ssize_t n = read(c, buf, sizeof buf);
        if (n <= 0) break;
        [in appendBytes:buf length:n];
        if (head == NSNotFound) {
          NSRange r = [in rangeOfData:[@"\r\n\r\n" dataUsingEncoding:NSUTF8StringEncoding] options:0 range:NSMakeRange(0, in.length)];
          if (r.location == NSNotFound) continue;
          head = r.location + 4;
          NSString *h = [[NSString alloc] initWithData:[in subdataWithRange:NSMakeRange(0, head)] encoding:NSUTF8StringEncoding].lowercaseString;
          NSRange cl = [h rangeOfString:@"content-length:"];
          if (cl.location != NSNotFound) need = [[h substringFromIndex:NSMaxRange(cl)] integerValue];
        }
        if (in.length >= head + need) break;
      }
      if (head == NSNotFound) { close(c); continue; }
      NSString *line = [[NSString alloc] initWithData:[in subdataWithRange:NSMakeRange(0, head)] encoding:NSUTF8StringEncoding];
      NSString *path = [line componentsSeparatedByString:@" "][1];
      NSDictionary *body = need ? [NSJSONSerialization JSONObjectWithData:[in subdataWithRange:NSMakeRange(head, need)] options:0 error:nil] : @{};
      NSData *reply = [@"ok" dataUsingEncoding:NSUTF8StringEncoding];
      NSString *type = @"text/plain";
      @try {
        if ([path isEqual:@"/shot"]) { reply = shot(); type = @"image/png"; }
        else if ([path isEqual:@"/words"]) { reply = words(); type = @"application/json"; }
        else if ([path isEqual:@"/touch"]) {
          __block NSString *r = @"ok";
          if ([body[@"wait"] boolValue]) dispatch_sync(dispatch_get_main_queue(), ^{ r = touch(body[@"fingers"]); });
          else dispatch_async(dispatch_get_main_queue(), ^{ touch(body[@"fingers"]); });
          reply = [r dataUsingEncoding:NSUTF8StringEncoding];
        }
        else if ([path isEqual:@"/type"]) dispatch_sync(dispatch_get_main_queue(), ^{ [[[XCUIApplication alloc] initWithBundleIdentifier:@"com.apple.mobilesafari"] typeText:body[@"text"]]; });
        else if ([path isEqual:@"/home"]) dispatch_sync(dispatch_get_main_queue(), ^{ [[XCUIDevice sharedDevice] pressButton:XCUIDeviceButtonHome]; });
        else if ([path isEqual:@"/front"]) dispatch_sync(dispatch_get_main_queue(), ^{ [[[XCUIApplication alloc] initWithBundleIdentifier:body[@"app"]] activate]; });
        else if ([path isEqual:@"/quit"]) done = YES;
      } @catch (NSException *e) { reply = [[@"failed: " stringByAppendingString:e.reason ?: @""] dataUsingEncoding:NSUTF8StringEncoding]; }
      NSString *h = [NSString stringWithFormat:@"HTTP/1.1 200 OK\r\nContent-Type: %@\r\nContent-Length: %lu\r\nConnection: close\r\n\r\n", type, (unsigned long)reply.length];
      write(c, h.UTF8String, strlen(h.UTF8String));
      write(c, reply.bytes, reply.length);
      close(c);
    }
  });
  while (!done) [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
  close(s);
}
@end
