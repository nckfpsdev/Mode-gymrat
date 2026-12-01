package com.hypertrophyos.app

import android.app.Activity
import android.os.Bundle
import android.widget.ScrollView
import android.widget.TextView

/**
 * Shown by Health Connect when the user asks why the app needs health
 * permissions (required for the permission flow on Android 13 and 14+).
 */
class PermissionsRationaleActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val text = TextView(this).apply {
            setPadding(48, 96, 48, 48)
            textSize = 16f
            setTextColor(0xFFF4F5F6.toInt())
            text = getString(R.string.health_permissions_rationale)
        }
        setContentView(ScrollView(this).apply { setBackgroundColor(0xFF0C0E10.toInt()); addView(text) })
    }
}
