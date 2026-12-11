# Regole aggiuntive per la versione di pubblicazione (minify).
# Il ponte nativo usa androidx.webkit (WebMessageListener), che non dipende dai nomi delle classi.

# LiteRT-LM (Gemma.AI): libreria nativa chiamata via JNI e oggetti letti con Gson per nome
-keep class com.google.ai.edge.litertlm.** { *; }
-keep class com.google.ai.edge.litert.** { *; }
-keep class com.google.gson.** { *; }
-dontwarn com.google.ai.edge.**
