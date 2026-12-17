# Merged into the consuming app's R8 configuration (consumerProguardFiles).

# The native push SDK instantiates the notification service extension by name, via
# Class.forName() on the <meta-data com.appambit.sdk.NotificationServiceExtension>
# value. AAPT only generates keep rules for manifest components, not meta-data values,
# so without these rules R8 strips or renames the class and no listener ever fires.
-keep class com.appambitpushnotifications.AppAmbitRNServiceExtension { <init>(); *; }
-keep class * implements com.appambit.sdk.IAppAmbitNotificationServiceExtension { <init>(); }
